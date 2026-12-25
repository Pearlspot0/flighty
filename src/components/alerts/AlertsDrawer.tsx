import {
  AlertTriangle,
  Bell,
  CheckCheck,
  MapPin,
  Plus,
  Radio,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AIRPORTS } from '../../data/airports';
import { setSimulatedSquawk } from '../../services/providers/flight/simulatorProvider';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftState, AlertRuleType } from '../../types/aviation';
import { formatUtcTimeWithSec } from '../../utils/aviation';

interface AlertsDrawerProps {
  allAircraft: AircraftState[];
}

export function AlertsDrawer({ allAircraft }: AlertsDrawerProps) {
  const alertsOpen = useFlightyStore((s) => s.alertsOpen);
  const setAlertsOpen = useFlightyStore((s) => s.setAlertsOpen);
  const alertRules = useFlightyStore((s) => s.alertRules);
  const addAlertRule = useFlightyStore((s) => s.addAlertRule);
  const toggleAlertRule = useFlightyStore((s) => s.toggleAlertRule);
  const deleteAlertRule = useFlightyStore((s) => s.deleteAlertRule);
  const triggeredAlerts = useFlightyStore((s) => s.triggeredAlerts);
  const acknowledgeAllAlerts = useFlightyStore((s) => s.acknowledgeAllAlerts);
  const clearAlertLog = useFlightyStore((s) => s.clearAlertLog);
  const soundEnabled = useFlightyStore((s) => s.providerConfig.soundAlertsEnabled);
  const updateProviderConfig = useFlightyStore((s) => s.updateProviderConfig);
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);

  const [tab, setTab] = useState<'log' | 'rules'>('log');
  const [newRuleType, setNewRuleType] = useState<AlertRuleType>('TAIL_WATCH');
  const [tailInput, setTailInput] = useState('');
  const [airlineInput, setAirlineInput] = useState('UAL');
  const [geofenceAirport, setGeofenceAirport] = useState('KSFO');
  const [geofenceRadiusNm, setGeofenceRadiusNm] = useState(150);

  if (!alertsOpen) return null;

  const handleCreateRule = () => {
    const id = `rule-${Date.now()}`;
    if (newRuleType === 'TAIL_WATCH') {
      const tails = tailInput
        .split(',')
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean);
      if (tails.length === 0) return;
      addAlertRule({
        id,
        name: `Tail Watch: ${tails.join(', ')}`,
        type: 'TAIL_WATCH',
        enabled: true,
        tailNumbers: tails,
      });
      setTailInput('');
    } else if (newRuleType === 'GEOFENCE') {
      const ap = AIRPORTS.find((a) => a.icao === geofenceAirport) ?? AIRPORTS[0];
      addAlertRule({
        id,
        name: `${ap.iata} Geofence (${geofenceRadiusNm} NM)`,
        type: 'GEOFENCE',
        enabled: true,
        geofence: {
          label: `${ap.icao} Terminal Area`,
          lat: ap.lat,
          lon: ap.lon,
          radiusNm: geofenceRadiusNm,
        },
      });
    } else if (newRuleType === 'AIRLINE_FLEET') {
      const code = airlineInput.trim().toUpperCase();
      if (!code) return;
      addAlertRule({
        id,
        name: `Fleet Activity: ${code}`,
        type: 'AIRLINE_FLEET',
        enabled: true,
        airlineIcao: code,
      });
    } else {
      addAlertRule({
        id,
        name: 'Emergency Squawks (7500/7600/7700)',
        type: 'EMERGENCY_SQUAWK',
        enabled: true,
        squawks: ['7500', '7600', '7700'],
      });
    }
  };

  const handleTriggerDemoEmergency = () => {
    const candidate = allAircraft.find(
      (a) => a.squawk !== '7700' && a.squawk !== '7600' && a.source === 'SIM'
    );
    if (candidate) {
      setSimulatedSquawk(candidate.icao24, '7600');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="cockpit-panel flex h-full w-[440px] max-w-full flex-col border-l border-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-slate-100">
              Alerting Engine & Geofences
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateProviderConfig({ soundAlertsEnabled: !soundEnabled })}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              title={soundEnabled ? 'Mute alert chimes' : 'Enable alert chimes'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-cyan-400" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setAlertsOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              aria-label="Close alerts panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center gap-1 border-b border-slate-800 px-4 py-2">
          <button
            type="button"
            onClick={() => setTab('log')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
              tab === 'log'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Event Log ({triggeredAlerts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
              tab === 'rules'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Active Rules ({alertRules.filter((r) => r.enabled).length})
          </button>
        </div>

        {/* TAB: EVENT LOG */}
        {tab === 'log' && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800/70 px-4 py-2 text-xs">
              <button
                type="button"
                onClick={handleTriggerDemoEmergency}
                className="flex items-center gap-1.5 rounded-md bg-red-500/15 px-2.5 py-1 text-[11px] font-medium text-red-300 border border-red-500/30 hover:bg-red-500/25"
              >
                <Radio className="h-3 w-3" />
                Simulate Squawk 7600
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={acknowledgeAllAlerts}
                  className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Ack All
                </button>
                <button
                  type="button"
                  onClick={clearAlertLog}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
              {triggeredAlerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-3.5 ${
                    a.severity === 'critical'
                      ? 'bg-red-500/8'
                      : a.severity === 'warning'
                      ? 'bg-amber-500/5'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 shrink-0 ${
                          a.severity === 'critical'
                            ? 'text-red-400'
                            : a.severity === 'warning'
                            ? 'text-amber-400'
                            : 'text-cyan-400'
                        }`}
                      />
                      <span className="font-mono-tech text-xs font-bold text-slate-100">
                        {a.callsign}
                      </span>
                      <span className="font-mono-tech text-[10px] text-slate-400">
                        ({a.registration})
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-slate-500">
                      {formatUtcTimeWithSec(a.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {a.message}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">{a.ruleName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const ac = allAircraft.find((x) => x.icao24 === a.icao24);
                        if (ac) {
                          selectAircraft(ac.icao24);
                          setActiveView('map');
                          triggerMapFly({ center: [ac.lon, ac.lat], zoom: 6 });
                          setAlertsOpen(false);
                        }
                      }}
                      className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[10px] font-medium text-cyan-300 hover:bg-slate-700"
                    >
                      <MapPin className="h-3 w-3" />
                      Locate
                    </button>
                  </div>
                </div>
              ))}
              {triggeredAlerts.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-500">
                  No alerts triggered yet. Active rules are monitoring live ADS-B traffic.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: CUSTOM RULE BUILDER */}
        {tab === 'rules' && (
          <div className="flex flex-1 flex-col overflow-y-auto p-4 space-y-4">
            <div className="cockpit-subpanel rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Add Custom Alert Rule
              </div>

              <select
                value={newRuleType}
                onChange={(e) => setNewRuleType(e.target.value as AlertRuleType)}
                className="w-full rounded-lg bg-[#080D17] px-2.5 py-1.5 text-xs text-slate-100 border border-slate-800"
              >
                <option value="TAIL_WATCH">Tail Number / Registration Watch</option>
                <option value="GEOFENCE">Airport / Sector Geofence Entry</option>
                <option value="AIRLINE_FLEET">Airline Fleet Departures</option>
                <option value="EMERGENCY_SQUAWK">Emergency Squawk Watch</option>
              </select>

              {newRuleType === 'TAIL_WATCH' && (
                <input
                  type="text"
                  value={tailInput}
                  onChange={(e) => setTailInput(e.target.value)}
                  placeholder="Tail numbers (comma-separated, e.g. N29981, G-XWBA)"
                  className="w-full rounded-lg bg-[#080D17] px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 border border-slate-800"
                />
              )}

              {newRuleType === 'GEOFENCE' && (
                <div className="space-y-2">
                  <select
                    value={geofenceAirport}
                    onChange={(e) => setGeofenceAirport(e.target.value)}
                    className="w-full rounded-lg bg-[#080D17] px-2.5 py-1.5 text-xs text-slate-100 border border-slate-800"
                  >
                    {AIRPORTS.map((a) => (
                      <option key={a.icao} value={a.icao}>
                        {a.iata} / {a.icao} — {a.city}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Geofence Radius</span>
                    <span className="font-mono-tech text-amber-300">
                      {geofenceRadiusNm} NM
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={400}
                    step={25}
                    value={geofenceRadiusNm}
                    onChange={(e) => setGeofenceRadiusNm(Number(e.target.value))}
                    className="cockpit-range w-full"
                  />
                </div>
              )}

              {newRuleType === 'AIRLINE_FLEET' && (
                <input
                  type="text"
                  maxLength={4}
                  value={airlineInput}
                  onChange={(e) => setAirlineInput(e.target.value)}
                  placeholder="Airline ICAO code (e.g. UAL, BAW, FDX)"
                  className="w-full rounded-lg bg-[#080D17] px-2.5 py-1.5 font-mono-tech text-xs uppercase text-slate-100 border border-slate-800"
                />
              )}

              <button
                type="button"
                onClick={handleCreateRule}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500/20 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/30"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Alert Rule
              </button>
            </div>

            <div className="space-y-2">
              {alertRules.map((rule) => (
                <div
                  key={rule.id}
                  className="cockpit-subpanel flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {rule.name}
                    </div>
                    <div className="mt-0.5 font-mono-tech text-[10px] text-slate-400">
                      {rule.type.replace('_', ' ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={() => toggleAlertRule(rule.id)}
                      className="h-4 w-4 accent-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() => deleteAlertRule(rule.id)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
