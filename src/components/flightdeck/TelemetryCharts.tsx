import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AircraftState } from '../../types/aviation';
import { formatUtcTime } from '../../utils/aviation';

interface TelemetryChartsProps {
  aircraft: AircraftState;
}

export function TelemetryCharts({ aircraft }: TelemetryChartsProps) {
  const chartData = useMemo(() => {
    return aircraft.trail.map((pt) => ({
      time: formatUtcTime(pt.timestamp),
      altitude: pt.altitudeFt,
      gs: pt.groundSpeedKts,
      tas: pt.trueAirspeedKts,
      vRate: pt.verticalRateFpm,
      mach: pt.mach,
    }));
  }, [aircraft.trail]);

  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
      {/* 1. Altitude Profile */}
      <div className="cockpit-subpanel rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Barometric Altitude
            </h3>
            <p className="text-[10px] text-slate-500">Flight profile (feet MSL)</p>
          </div>
          <span className="font-mono-tech text-xs font-bold text-cyan-300">
            {aircraft.altitudeFt.toLocaleString()} ft
          </span>
        </div>
        <div className="h-[175px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="altGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis
                dataKey="time"
                tick={{ fill: '#64748B', fontSize: 10 }}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                tick={{ fill: '#64748B', fontSize: 10 }}
                tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0F19',
                  border: '1px solid rgba(148,163,184,0.22)',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(val) => [`${Number(val ?? 0).toLocaleString()} ft`, 'Altitude']}
              />
              <Area
                type="monotone"
                dataKey="altitude"
                stroke="#38BDF8"
                strokeWidth={2}
                fill="url(#altGrad)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Groundspeed vs. True Airspeed */}
      <div className="cockpit-subpanel rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Groundspeed vs. TAS
            </h3>
            <p className="text-[10px] text-slate-500">Knots (Emerald GS · Sky TAS)</p>
          </div>
          <span className="font-mono-tech text-xs font-bold text-emerald-400">
            {aircraft.groundSpeedKts} / {aircraft.trueAirspeedKts} kt
          </span>
        </div>
        <div className="h-[175px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis
                dataKey="time"
                tick={{ fill: '#64748B', fontSize: 10 }}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                tick={{ fill: '#64748B', fontSize: 10 }}
                domain={['dataMin - 30', 'dataMax + 30']}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0F19',
                  border: '1px solid rgba(148,163,184,0.22)',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(val, name) => [
                  `${val ?? 0} kt`,
                  name === 'gs' ? 'Groundspeed' : 'True Airspeed',
                ]}
              />
              <Line
                type="monotone"
                dataKey="gs"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="tas"
                stroke="#38BDF8"
                strokeWidth={1.7}
                strokeDasharray="4 3"
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Vertical Speed Rate (fpm) */}
      <div className="cockpit-subpanel rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Vertical Speed Rate
            </h3>
            <p className="text-[10px] text-slate-500">Climb (+) / Descent (-) fpm</p>
          </div>
          <span
            className={`font-mono-tech text-xs font-bold ${
              aircraft.verticalRateFpm > 120
                ? 'text-emerald-400'
                : aircraft.verticalRateFpm < -120
                ? 'text-amber-400'
                : 'text-slate-300'
            }`}
          >
            {aircraft.verticalRateFpm > 0 ? '+' : ''}
            {aircraft.verticalRateFpm} fpm
          </span>
        </div>
        <div className="h-[175px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis
                dataKey="time"
                tick={{ fill: '#64748B', fontSize: 10 }}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                tick={{ fill: '#64748B', fontSize: 10 }}
                tickFormatter={(v: number) => `${v}`}
              />
              <ReferenceLine y={0} stroke="rgba(148,163,184,0.35)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0F19',
                  border: '1px solid rgba(148,163,184,0.22)',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(val) => [`${val ?? 0} fpm`, 'Vertical Rate']}
              />
              <Bar dataKey="vRate" radius={[2, 2, 0, 0]} isAnimationActive={false}>
                {chartData.map((entry, idx) => (
                  <Cell
                    key={`cell-${idx}`}
                    fill={
                      entry.vRate > 120
                        ? '#10B981'
                        : entry.vRate < -120
                        ? '#F59E0B'
                        : '#38BDF8'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
