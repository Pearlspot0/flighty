import {
  Building2,
  Calendar,
  Compass,
  Cpu,
  Gauge,
  MapPin,
  Package,
  Plane,
  Search,
  Users,
  Wifi,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { FLEET_DATABASE } from '../../data/fleetDatabase';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftCategory, AircraftState } from '../../types/aviation';
import { getCategoryColor, getCategoryLabel } from '../../utils/aviation';

interface FleetDatabaseViewProps {
  allAircraft: AircraftState[];
}

export function FleetDatabaseView({ allAircraft }: FleetDatabaseViewProps) {
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | AircraftCategory>('all');
  const [selectedReg, setSelectedReg] = useState<string>(
    FLEET_DATABASE[0]?.registration ?? ''
  );

  const liveByIcao24 = useMemo(() => {
    const map = new Map<string, AircraftState>();
    for (const ac of allAircraft) map.set(ac.icao24.toLowerCase(), ac);
    return map;
  }, [allAircraft]);

  const filteredFleet = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FLEET_DATABASE.filter((f) => {
      if (catFilter !== 'all' && f.category !== catFilter) return false;
      if (!q) return true;
      const hay = `${f.registration} ${f.icao24} ${f.msn} ${f.aircraftModel} ${f.aircraftTypeCode} ${f.operator} ${f.operatorIcao} ${f.homeBaseIcao}`.toLowerCase();
      return hay.includes(q);
    });
  }, [query, catFilter]);

  const activeAirframe = useMemo(() => {
    return (
      filteredFleet.find((f) => f.registration === selectedReg) ??
      filteredFleet[0] ??
      null
    );
  }, [filteredFleet, selectedReg]);

  const liveMatch = activeAirframe
    ? liveByIcao24.get(activeAirframe.icao24.toLowerCase()) ?? null
    : null;

  return (
    <div className="flex h-full flex-col bg-[#0B0F19] p-4 gap-3 overflow-hidden">
      {/* Header */}
      <div className="cockpit-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Plane className="h-5 w-5 text-cyan-400" />
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-100">
              Airframe & Fleet Intelligence Database
            </h1>
            <p className="text-[11px] text-slate-400">
              Tail-number lookup, cabin configurations, SATCOM suites, and recent flight logs
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tail, ICAO24, MSN, airline..."
              className="w-full rounded-lg bg-[#080D17] py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder-slate-500 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#080D17] p-1 border border-slate-800">
            {(['all', 'commercial', 'cargo', 'military', 'ga'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize transition ${
                  catFilter === c
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {c === 'ga' ? 'GA/Biz' : c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-12">
        {/* Airframe Registry List */}
        <div className="cockpit-panel flex flex-col overflow-hidden rounded-xl lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2 text-[11px] text-slate-400">
            <span>Registered Airframes ({filteredFleet.length})</span>
            <span className="font-mono-tech text-[10px] text-emerald-400">
              {FLEET_DATABASE.filter((f) => liveByIcao24.has(f.icao24.toLowerCase())).length} AIRBORNE
            </span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {filteredFleet.map((f) => {
              const isSelected = activeAirframe?.registration === f.registration;
              const isLive = liveByIcao24.has(f.icao24.toLowerCase());
              const catColor = getCategoryColor(f.category);
              return (
                <button
                  key={f.registration}
                  type="button"
                  onClick={() => setSelectedReg(f.registration)}
                  className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left transition ${
                    isSelected ? 'bg-cyan-500/12' : 'hover:bg-slate-800/45'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-xs font-bold text-slate-100">
                        {f.registration}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase"
                        style={{ backgroundColor: `${catColor}20`, color: catColor }}
                      >
                        {f.aircraftTypeCode}
                      </span>
                      {isLive && (
                        <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          LIVE
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">
                      {f.operator} · {f.aircraftModel}
                    </div>
                  </div>
                  <div className="pl-2 text-right font-mono-tech text-[10px] text-slate-500 shrink-0">
                    <div>HEX {f.icao24.toUpperCase()}</div>
                    <div>{f.ageYears.toFixed(1)} yrs</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Detailed Airframe Dossier */}
        <div className="cockpit-panel flex flex-col overflow-y-auto rounded-xl p-5 lg:col-span-8 space-y-5">
          {activeAirframe ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-mono-tech text-2xl font-bold text-slate-50">
                      {activeAirframe.registration}
                    </h2>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono-tech text-xs font-semibold uppercase text-cyan-300">
                      ICAO24 {activeAirframe.icao24}
                    </span>
                    <span
                      className="rounded-md px-2 py-0.5 text-xs font-semibold"
                      style={{
                        backgroundColor: `${getCategoryColor(activeAirframe.category)}20`,
                        color: getCategoryColor(activeAirframe.category),
                      }}
                    >
                      {getCategoryLabel(activeAirframe.category)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    {activeAirframe.aircraftModel} ·{' '}
                    <span className="text-slate-400">
                      {activeAirframe.operator}
                      {activeAirframe.alliance ? ` (${activeAirframe.alliance})` : ''}
                    </span>
                  </p>
                </div>

                {liveMatch && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        selectAircraft(liveMatch.icao24);
                        setActiveView('map');
                        triggerMapFly({
                          center: [liveMatch.lon, liveMatch.lat],
                          zoom: 5.5,
                        });
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/30"
                    >
                      <MapPin className="h-4 w-4" />
                      Track Live ({liveMatch.callsign})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        selectAircraft(liveMatch.icao24);
                        setActiveView('flightdeck');
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                    >
                      <Gauge className="h-4 w-4 text-emerald-400" />
                      FlightDeck
                    </button>
                  </div>
                )}
              </div>

              {/* Technical Specifications Grid */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="cockpit-subpanel rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                    <Calendar className="h-3 w-3 text-cyan-400" />
                    Airframe Age
                  </div>
                  <div className="mt-1 font-mono-tech text-base font-bold text-slate-100">
                    {activeAirframe.ageYears.toFixed(1)} yrs
                  </div>
                  <div className="font-mono-tech text-[10px] text-slate-500">
                    Deliv. {activeAirframe.deliveryDate}
                  </div>
                </div>

                <div className="cockpit-subpanel rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                    <Building2 className="h-3 w-3 text-amber-400" />
                    MSN / Home Base
                  </div>
                  <div className="mt-1 font-mono-tech text-base font-bold text-slate-100">
                    MSN {activeAirframe.msn}
                  </div>
                  <div className="font-mono-tech text-[10px] text-slate-500">
                    Base {activeAirframe.homeBaseIcao}
                    {activeAirframe.lineNumber ? ` · LN ${activeAirframe.lineNumber}` : ''}
                  </div>
                </div>

                <div className="cockpit-subpanel rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                    <Compass className="h-3 w-3 text-emerald-400" />
                    Max Range / Ceiling
                  </div>
                  <div className="mt-1 font-mono-tech text-base font-bold text-slate-100">
                    {activeAirframe.maxRangeNm.toLocaleString()} NM
                  </div>
                  <div className="font-mono-tech text-[10px] text-slate-500">
                    FL{Math.round(activeAirframe.serviceCeilingFt / 100)} · MTOW{' '}
                    {activeAirframe.mtowTonnes}t
                  </div>
                </div>

                <div className="cockpit-subpanel rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                    <Cpu className="h-3 w-3 text-sky-400" />
                    Powerplant
                  </div>
                  <div className="mt-1 text-xs font-semibold leading-snug text-slate-100">
                    {activeAirframe.engines}
                  </div>
                </div>
              </div>

              {/* Cabin Configuration & Connectivity */}
              <div className="cockpit-subpanel rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    {activeAirframe.cabin.cargoCapacityKg ? (
                      <Package className="h-4 w-4 text-amber-400" />
                    ) : (
                      <Users className="h-4 w-4 text-cyan-400" />
                    )}
                    <span>
                      {activeAirframe.cabin.cargoCapacityKg
                        ? 'Freighter Deck & Payload Configuration'
                        : `Cabin Layout (${activeAirframe.cabin.totalSeats} Total Seats)`}
                    </span>
                  </div>
                  {activeAirframe.cabin.cargoCapacityKg && (
                    <span className="font-mono-tech text-xs font-bold text-amber-300">
                      Max Payload {(activeAirframe.cabin.cargoCapacityKg / 1000).toFixed(1)} Tonnes
                    </span>
                  )}
                </div>

                {/* Proportional Seat Bar */}
                {activeAirframe.cabin.totalSeats > 0 && !activeAirframe.cabin.cargoCapacityKg && (
                  <div>
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-900">
                      {activeAirframe.cabin.first > 0 && (
                        <div
                          className="bg-amber-400"
                          style={{
                            width: `${(activeAirframe.cabin.first / activeAirframe.cabin.totalSeats) * 100}%`,
                          }}
                          title={`First: ${activeAirframe.cabin.first}`}
                        />
                      )}
                      {activeAirframe.cabin.business > 0 && (
                        <div
                          className="bg-cyan-400"
                          style={{
                            width: `${(activeAirframe.cabin.business / activeAirframe.cabin.totalSeats) * 100}%`,
                          }}
                          title={`Business: ${activeAirframe.cabin.business}`}
                        />
                      )}
                      {activeAirframe.cabin.premiumEconomy > 0 && (
                        <div
                          className="bg-emerald-400"
                          style={{
                            width: `${(activeAirframe.cabin.premiumEconomy / activeAirframe.cabin.totalSeats) * 100}%`,
                          }}
                          title={`Premium Economy: ${activeAirframe.cabin.premiumEconomy}`}
                        />
                      )}
                      {activeAirframe.cabin.economy > 0 && (
                        <div
                          className="bg-slate-500"
                          style={{
                            width: `${(activeAirframe.cabin.economy / activeAirframe.cabin.totalSeats) * 100}%`,
                          }}
                          title={`Economy: ${activeAirframe.cabin.economy}`}
                        />
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-4 font-mono-tech text-[11px]">
                      {activeAirframe.cabin.first > 0 && (
                        <span className="flex items-center gap-1.5 text-amber-300">
                          <span className="h-2 w-2 rounded-full bg-amber-400" />
                          First / VIP: {activeAirframe.cabin.first}
                        </span>
                      )}
                      {activeAirframe.cabin.business > 0 && (
                        <span className="flex items-center gap-1.5 text-cyan-300">
                          <span className="h-2 w-2 rounded-full bg-cyan-400" />
                          Business: {activeAirframe.cabin.business}
                        </span>
                      )}
                      {activeAirframe.cabin.premiumEconomy > 0 && (
                        <span className="flex items-center gap-1.5 text-emerald-300">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          Prem. Economy: {activeAirframe.cabin.premiumEconomy}
                        </span>
                      )}
                      {activeAirframe.cabin.economy > 0 && (
                        <span className="flex items-center gap-1.5 text-slate-300">
                          <span className="h-2 w-2 rounded-full bg-slate-500" />
                          Economy: {activeAirframe.cabin.economy}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-3 sm:grid-cols-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Wifi className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <span className="text-slate-400">Connectivity:</span>
                    <span className="font-medium text-slate-100">
                      {activeAirframe.cabin.wifiProvider}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-300">
                    <Cpu className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span className="text-slate-400">Datalink:</span>
                    <span className="font-medium text-slate-100">
                      {activeAirframe.cabin.satcomSystem}
                    </span>
                  </div>
                </div>
              </div>

              {/* Recent Flight History Table */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Recent Operational Flight History
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-800/80">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/90 text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2.5">Date</th>
                        <th className="px-3.5 py-2.5">Flight</th>
                        <th className="px-3.5 py-2.5">Route</th>
                        <th className="px-3.5 py-2.5">Block Time</th>
                        <th className="px-3.5 py-2.5">Max Alt</th>
                        <th className="px-3.5 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono-tech">
                      {activeAirframe.recentFlights.map((rf, i) => (
                        <tr key={`${rf.flightNumber}-${i}`} className="hover:bg-slate-800/35">
                          <td className="px-3.5 py-2.5 text-slate-400">{rf.date}</td>
                          <td className="px-3.5 py-2.5 font-semibold text-slate-100">
                            {rf.flightNumber}
                          </td>
                          <td className="px-3.5 py-2.5 text-cyan-300">
                            {rf.originIata} → {rf.destinationIata}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-300">{rf.blockTime}</td>
                          <td className="px-3.5 py-2.5 text-slate-400">
                            FL{Math.round(rf.maxAltitudeFt / 100)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                rf.status === 'IN FLIGHT'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : rf.status === 'DIVERTED'
                                  ? 'bg-red-500/20 text-red-300'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {rf.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
              No airframes match your search query.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
