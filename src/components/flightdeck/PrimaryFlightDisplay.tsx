import type { AircraftState } from '../../types/aviation';
import { formatFlightLevel, isEmergencySquawk } from '../../utils/aviation';

interface PrimaryFlightDisplayProps {
  aircraft: AircraftState;
}

export function PrimaryFlightDisplay({ aircraft }: PrimaryFlightDisplayProps) {
  const pitch = Math.max(-25, Math.min(25, aircraft.pitchDeg));
  const roll = Math.max(-45, Math.min(45, aircraft.rollDeg));
  const ias = Math.round(aircraft.indicatedAirspeedKts);
  const alt = Math.round(aircraft.altitudeFt);
  const vRate = Math.round(aircraft.verticalRateFpm);
  const hdg = Math.round(aircraft.headingDeg) % 360;
  const trk = Math.round(aircraft.trackDeg) % 360;
  const isEmerg = isEmergencySquawk(aircraft.squawk);

  // Attitude pixels per degree
  const pxPerDeg = 5.2;
  const pitchOffset = pitch * pxPerDeg;

  // Airspeed tape tick values around current IAS
  const baseSpeed = Math.floor(ias / 10) * 10;
  const speedTicks: number[] = [];
  for (let s = baseSpeed - 60; s <= baseSpeed + 60; s += 10) {
    if (s >= 0) speedTicks.push(s);
  }

  // Altitude tape tick values around current altitude (every 200 ft)
  const baseAlt = Math.floor(alt / 200) * 200;
  const altTicks: number[] = [];
  for (let a = baseAlt - 1200; a <= baseAlt + 1200; a += 200) {
    if (a >= 0) altTicks.push(a);
  }

  // Heading tape ticks around current heading (every 5 deg)
  const baseHdg = Math.floor(hdg / 5) * 5;
  const hdgTicks: number[] = [];
  for (let d = baseHdg - 40; d <= baseHdg + 40; d += 5) {
    hdgTicks.push(d);
  }

  // Relative track bug offset on heading tape
  let trackDiff = trk - hdg;
  if (trackDiff > 180) trackDiff -= 360;
  if (trackDiff < -180) trackDiff += 360;
  const trackBugX = 290 + Math.max(-110, Math.min(110, trackDiff * 3.4));

  // VSI needle endpoint
  const clampedVsi = Math.max(-4000, Math.min(4000, vRate));
  const vsiY = 186 - (clampedVsi / 4000) * 102;

  // Wind arrow relative to aircraft heading
  const relWindDeg = (aircraft.windDirDeg - hdg + 360) % 360;

  // FMA mode labels
  const fmaPitch =
    aircraft.phase === 'CLIMB'
      ? 'FLCH CLB'
      : aircraft.phase === 'DESCENT'
      ? 'VNAV PATH'
      : aircraft.phase === 'APPROACH'
      ? 'G/S LOC'
      : 'ALT HOLD';
  const fmaThr =
    aircraft.phase === 'CLIMB'
      ? 'THR REF'
      : aircraft.phase === 'DESCENT'
      ? 'IDLE'
      : 'SPD';

  const cardinalLabel = (deg: number) => {
    const norm = ((deg % 360) + 360) % 360;
    if (norm === 0) return 'N';
    if (norm === 90) return 'E';
    if (norm === 180) return 'S';
    if (norm === 270) return 'W';
    return (norm / 10).toString().padStart(2, '0');
  };

  return (
    <div className="cockpit-subpanel relative overflow-hidden rounded-xl p-2">
      <svg
        viewBox="0 0 640 448"
        className="h-auto w-full select-none"
        role="img"
        aria-label={`Primary Flight Display for ${aircraft.callsign}`}
      >
        <defs>
          <linearGradient id="pfd-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#083B6F" />
            <stop offset="100%" stopColor="#1B75BC" />
          </linearGradient>
          <linearGradient id="pfd-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C4A22" />
            <stop offset="100%" stopColor="#3B210E" />
          </linearGradient>
          <clipPath id="adi-clip">
            <rect x="148" y="54" width="284" height="264" rx="22" />
          </clipPath>
          <clipPath id="spd-clip">
            <rect x="26" y="54" width="96" height="264" rx="6" />
          </clipPath>
          <clipPath id="alt-clip">
            <rect x="458" y="68" width="102" height="244" rx="4" />
          </clipPath>
          <clipPath id="hdg-clip">
            <rect x="148" y="348" width="284" height="58" rx="6" />
          </clipPath>
        </defs>

        {/* Outer PFD Glass Bezel */}
        <rect
          x="4"
          y="4"
          width="632"
          height="440"
          rx="12"
          fill="#070B13"
          stroke="rgba(148,163,184,0.22)"
          strokeWidth="1.5"
        />

        {/* TOP FLIGHT MODE ANNUNCIATOR (FMA) */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="12" fontWeight="700">
          <rect x="26" y="14" width="588" height="28" rx="4" fill="#0F172A" stroke="rgba(148,163,184,0.18)" />
          <line x1="168" y1="14" x2="168" y2="42" stroke="rgba(148,163,184,0.2)" />
          <line x1="316" y1="14" x2="316" y2="42" stroke="rgba(148,163,184,0.2)" />
          <line x1="464" y1="14" x2="464" y2="42" stroke="rgba(148,163,184,0.2)" />

          <text x="97" y="32" textAnchor="middle" fill="#10B981">
            {fmaThr}
          </text>
          <text x="242" y="32" textAnchor="middle" fill="#10B981">
            LNAV
          </text>
          <text x="390" y="32" textAnchor="middle" fill="#10B981">
            {fmaPitch}
          </text>
          <text
            x="539"
            y="32"
            textAnchor="middle"
            fill={isEmerg ? '#EF4444' : '#38BDF8'}
          >
            {isEmerg ? `SQK ${aircraft.squawk}` : 'CMD A · FD'}
          </text>
        </g>

        {/* ============================================================
            CENTER ATTITUDE INDICATOR (ARTIFICIAL HORIZON)
           ============================================================ */}
        <g clipPath="url(#adi-clip)">
          <g
            style={{
              transform: `translate(290px, 186px) rotate(${-roll}deg) translate(0px, ${pitchOffset}px)`,
              transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Sky & Ground Hemispheres */}
            <rect x="-340" y="-360" width="680" height="360" fill="url(#pfd-sky)" />
            <rect x="-340" y="0" width="680" height="360" fill="url(#pfd-ground)" />
            {/* Horizon Line */}
            <line x1="-340" y1="0" x2="340" y2="0" stroke="#F8FAFC" strokeWidth="2.2" />

            {/* Calibrated Pitch Ladder (-20 to +20 deg) */}
            {[-20, -15, -10, -5, -2.5, 2.5, 5, 10, 15, 20].map((deg) => {
              const y = -deg * pxPerDeg;
              const isMajor = deg % 10 === 0;
              const isHalf = Math.abs(deg % 5) === 0;
              const halfW = isMajor ? 46 : isHalf ? 24 : 12;
              return (
                <g key={deg}>
                  <line
                    x1={-halfW}
                    y1={y}
                    x2={halfW}
                    y2={y}
                    stroke="#F8FAFC"
                    strokeWidth={isMajor ? 1.8 : 1.2}
                    strokeDasharray={deg < 0 ? '6 4' : undefined}
                  />
                  {isMajor && (
                    <>
                      <text
                        x={-halfW - 14}
                        y={y + 4}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                      >
                        {Math.abs(deg)}
                      </text>
                      <text
                        x={halfW + 14}
                        y={y + 4}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                      >
                        {Math.abs(deg)}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* Top Bank Angle Scale Arc */}
          <g transform="translate(290, 186)">
            <path
              d="M -98 -68 A 118 118 0 0 1 98 -68"
              fill="none"
              stroke="rgba(248,250,252,0.65)"
              strokeWidth="1.4"
            />
            {[-45, -30, -20, -10, 0, 10, 20, 30, 45].map((ang) => {
              const len = ang === 0 || Math.abs(ang) === 30 ? 9 : 5;
              return (
                <line
                  key={ang}
                  x1="0"
                  y1="-118"
                  x2="0"
                  y2={-118 - len}
                  stroke="#F8FAFC"
                  strokeWidth={ang === 0 ? 2 : 1.3}
                  transform={`rotate(${ang})`}
                />
              );
            })}
            {/* Bank Angle Pointer */}
            <g
              style={{
                transform: `rotate(${-roll}deg)`,
                transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <polygon points="0,-116 -6,-106 6,-106" fill="#F59E0B" />
              <rect x="-7" y="-103" width="14" height="3" fill="#F8FAFC" />
            </g>
          </g>

          {/* Flight Director Crosshairs (Cyan) */}
          <line
            x1="238"
            y1="186"
            x2="342"
            y2="186"
            stroke="#38BDF8"
            strokeWidth="2"
            opacity="0.85"
          />
          <line
            x1="290"
            y1="142"
            x2="290"
            y2="230"
            stroke="#38BDF8"
            strokeWidth="2"
            opacity="0.85"
          />

          {/* Fixed Aircraft Boresight Reference Symbol */}
          <g>
            <rect x="286" y="182" width="8" height="8" fill="#0B0F19" stroke="#F59E0B" strokeWidth="2" />
            <path
              d="M 218 184 H 264 V 196 H 258 V 190 H 218 Z"
              fill="#0B0F19"
              stroke="#F59E0B"
              strokeWidth="2"
            />
            <path
              d="M 362 184 H 316 V 196 H 322 V 190 H 362 Z"
              fill="#0B0F19"
              stroke="#F59E0B"
              strokeWidth="2"
            />
          </g>
        </g>
        {/* ADI Frame Border */}
        <rect
          x="148"
          y="54"
          width="284"
          height="264"
          rx="22"
          fill="none"
          stroke="rgba(148,163,184,0.3)"
          strokeWidth="1.5"
        />

        {/* ============================================================
            LEFT AIRSPEED TAPE (IAS / TAS / MACH)
           ============================================================ */}
        <rect
          x="26"
          y="54"
          width="96"
          height="264"
          rx="6"
          fill="#111827"
          stroke="rgba(148,163,184,0.22)"
        />
        <g clipPath="url(#spd-clip)" fontFamily="JetBrains Mono, monospace">
          {speedTicks.map((spd) => {
            const y = 186 - (spd - ias) * 2.4;
            const isMajor = spd % 20 === 0;
            return (
              <g key={spd}>
                <line
                  x1={isMajor ? 104 : 110}
                  y1={y}
                  x2={122}
                  y2={y}
                  stroke="#CBD5E1"
                  strokeWidth={isMajor ? 1.6 : 1}
                />
                {isMajor && (
                  <text
                    x="98"
                    y={y + 4}
                    textAnchor="end"
                    fill="#E2E8F0"
                    fontSize="12"
                    fontWeight="600"
                  >
                    {spd}
                  </text>
                )}
              </g>
            );
          })}
          {/* Overspeed Red/White Barber Pole (above 340 IAS) */}
          <rect
            x="116"
            y={Math.min(318, 186 - (340 - ias) * 2.4 - 90)}
            width="6"
            height="90"
            fill="#EF4444"
            opacity="0.8"
          />
        </g>

        {/* IAS Center Digital Readout Box */}
        <g fontFamily="JetBrains Mono, monospace">
          <path
            d="M 28 170 H 104 L 116 186 L 104 202 H 28 Z"
            fill="#070B13"
            stroke="#38BDF8"
            strokeWidth="1.8"
          />
          <text
            x="96"
            y="192"
            textAnchor="end"
            fill="#F8FAFC"
            fontSize="18"
            fontWeight="700"
          >
            {ias}
          </text>
          <text x="34" y="182" fill="#64748B" fontSize="9" fontWeight="600">
            IAS
          </text>
        </g>

        {/* Speed Bottom Telemetry (Mach / GS / TAS) */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="11">
          <rect x="26" y="324" width="96" height="22" rx="4" fill="#0F172A" stroke="rgba(148,163,184,0.18)" />
          <text x="74" y="339" textAnchor="middle" fill="#10B981" fontWeight="700">
            M {aircraft.mach.toFixed(3).slice(1)}
          </text>

          <rect x="26" y="352" width="96" height="54" rx="6" fill="#0F172A" stroke="rgba(148,163,184,0.18)" />
          <text x="34" y="369" fill="#94A3B8" fontSize="10">
            GS
          </text>
          <text x="114" y="369" textAnchor="end" fill="#38BDF8" fontWeight="700">
            {aircraft.groundSpeedKts} KT
          </text>
          <text x="34" y="388" fill="#94A3B8" fontSize="10">
            TAS
          </text>
          <text x="114" y="388" textAnchor="end" fill="#E2E8F0" fontWeight="600">
            {aircraft.trueAirspeedKts} KT
          </text>
          <text x="34" y="402" fill="#64748B" fontSize="9">
            OAT {aircraft.oatCelsius}°C
          </text>
        </g>

        {/* ============================================================
            RIGHT ALTITUDE TAPE & VERTICAL SPEED INDICATOR (VSI)
           ============================================================ */}
        <rect
          x="458"
          y="54"
          width="102"
          height="264"
          rx="6"
          fill="#111827"
          stroke="rgba(148,163,184,0.22)"
        />
        <g clipPath="url(#alt-clip)" fontFamily="JetBrains Mono, monospace">
          {altTicks.map((a) => {
            const y = 186 - ((a - alt) / 200) * 26;
            const isMajor = a % 1000 === 0;
            return (
              <g key={a}>
                <line
                  x1="458"
                  y1={y}
                  x2={isMajor ? 474 : 468}
                  y2={y}
                  stroke="#CBD5E1"
                  strokeWidth={isMajor ? 1.8 : 1}
                />
                {a % 400 === 0 && (
                  <text
                    x="478"
                    y={y + 4}
                    fill={isMajor ? '#F8FAFC' : '#94A3B8'}
                    fontSize={isMajor ? '12' : '10'}
                    fontWeight={isMajor ? '700' : '500'}
                  >
                    {a.toLocaleString()}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {/* Selected Target MCP Altitude Box (Top) */}
        <g fontFamily="JetBrains Mono, monospace">
          <rect
            x="458"
            y="48"
            width="102"
            height="19"
            rx="3"
            fill="#070B13"
            stroke="#38BDF8"
            strokeWidth="1.2"
          />
          <text x="509" y="61" textAnchor="middle" fill="#38BDF8" fontSize="11" fontWeight="700">
            {formatFlightLevel(aircraft.selectedAltitudeFt)}
          </text>
        </g>

        {/* Altitude Center Digital Readout Box */}
        <g fontFamily="JetBrains Mono, monospace">
          <path
            d="M 464 186 L 476 170 H 558 V 202 H 476 Z"
            fill="#070B13"
            stroke="#38BDF8"
            strokeWidth="1.8"
          />
          <text
            x="552"
            y="192"
            textAnchor="end"
            fill="#F8FAFC"
            fontSize="16"
            fontWeight="700"
          >
            {alt.toLocaleString()}
          </text>
        </g>

        {/* Baro / Altimeter Setting Box (Bottom) */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="11">
          <rect x="458" y="324" width="102" height="22" rx="4" fill="#0F172A" stroke="rgba(148,163,184,0.18)" />
          <text x="509" y="339" textAnchor="middle" fill="#F59E0B" fontWeight="700">
            {alt >= 18000 ? 'STD 29.92' : '29.96 IN'}
          </text>
        </g>

        {/* VERTICAL SPEED INDICATOR (VSI) */}
        <g fontFamily="JetBrains Mono, monospace">
          <rect
            x="568"
            y="72"
            width="46"
            height="228"
            rx="6"
            fill="#0F172A"
            stroke="rgba(148,163,184,0.2)"
          />
          {[-4, -2, -1, 0, 1, 2, 4].map((val) => {
            const y = 186 - (val / 4) * 102;
            return (
              <g key={val}>
                <line
                  x1="572"
                  y1={y}
                  x2={val === 0 ? 592 : 582}
                  y2={y}
                  stroke={val === 0 ? '#94A3B8' : '#64748B'}
                  strokeWidth={val === 0 ? 1.8 : 1.1}
                />
                {val !== 0 && (
                  <text x="598" y={y + 3} textAnchor="middle" fill="#94A3B8" fontSize="9">
                    {Math.abs(val)}
                  </text>
                )}
              </g>
            );
          })}
          {/* Dynamic VSI Needle */}
          <line
            x1="612"
            y1="186"
            x2="576"
            y2={vsiY}
            stroke={vRate > 120 ? '#10B981' : vRate < -120 ? '#F59E0B' : '#38BDF8'}
            strokeWidth="2.6"
            strokeLinecap="round"
            style={{ transition: 'all 500ms ease-out' }}
          />
          {/* Numeric VSI Pill */}
          <rect x="566" y="324" width="52" height="22" rx="4" fill="#0F172A" stroke="rgba(148,163,184,0.18)" />
          <text
            x="592"
            y="339"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill={vRate > 120 ? '#10B981' : vRate < -120 ? '#F59E0B' : '#CBD5E1'}
          >
            {vRate > 0 ? `+${vRate}` : vRate}
          </text>
        </g>

        {/* ============================================================
            BOTTOM HEADING TAPE (HSI)
           ============================================================ */}
        <rect
          x="148"
          y="348"
          width="284"
          height="58"
          rx="6"
          fill="#111827"
          stroke="rgba(148,163,184,0.22)"
        />
        <g clipPath="url(#hdg-clip)" fontFamily="JetBrains Mono, monospace">
          {hdgTicks.map((deg) => {
            const x = 290 + (deg - hdg) * 3.4;
            const isMajor = deg % 10 === 0;
            return (
              <g key={deg}>
                <line
                  x1={x}
                  y1="348"
                  x2={x}
                  y2={isMajor ? 363 : 357}
                  stroke="#CBD5E1"
                  strokeWidth={isMajor ? 1.6 : 1}
                />
                {isMajor && (
                  <text
                    x={x}
                    y="381"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="12"
                    fontWeight="600"
                  >
                    {cardinalLabel(deg)}
                  </text>
                )}
              </g>
            );
          })}
          {/* Ground Track Diamond Bug (Emerald) */}
          <polygon
            points={`${trackBugX},350 ${trackBugX - 5},358 ${trackBugX},366 ${trackBugX + 5},358`}
            fill="#10B981"
          />
        </g>

        {/* Heading Digital Center Box */}
        <g fontFamily="JetBrains Mono, monospace">
          <polygon points="290,348 284,339 296,339" fill="#38BDF8" />
          <rect
            x="258"
            y="386"
            width="64"
            height="26"
            rx="4"
            fill="#070B13"
            stroke="#38BDF8"
            strokeWidth="1.8"
          />
          <text
            x="290"
            y="404"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="14"
            fontWeight="700"
          >
            {hdg.toString().padStart(3, '0')}°
          </text>
          <text x="158" y="426" fill="#94A3B8" fontSize="10">
            TRK{' '}
            <tspan fill="#10B981" fontWeight="700">
              {trk.toString().padStart(3, '0')}°
            </tspan>
          </text>
          <text x="422" y="426" textAnchor="end" fill="#94A3B8" fontSize="10">
            NEXT{' '}
            <tspan fill="#38BDF8" fontWeight="700">
              {aircraft.nextWaypoint} ({aircraft.nextWaypointDistNm} NM)
            </tspan>
          </text>
        </g>

        {/* WIND VECTOR COMPASS MODULE (Bottom Right) */}
        <g fontFamily="JetBrains Mono, monospace">
          <rect
            x="458"
            y="352"
            width="156"
            height="54"
            rx="6"
            fill="#0F172A"
            stroke="rgba(148,163,184,0.18)"
          />
          <circle cx="484" cy="379" r="17" fill="#070B13" stroke="rgba(56,189,248,0.35)" />
          <g
            style={{
              transform: `translate(484px, 379px) rotate(${relWindDeg}deg)`,
              transition: 'transform 600ms ease-out',
            }}
          >
            <line x1="0" y1="-11" x2="0" y2="11" stroke="#38BDF8" strokeWidth="2" />
            <polygon points="0,12 -4,5 4,5" fill="#38BDF8" />
          </g>
          <text x="506" y="369" fill="#94A3B8" fontSize="8.5">
            WIND ALOFT
          </text>
          <text x="506" y="384" fill="#38BDF8" fontSize="12" fontWeight="700">
            {aircraft.windDirDeg.toString().padStart(3, '0')}° / {aircraft.windSpeedKts}KT
          </text>
          <text x="506" y="398" fill="#94A3B8" fontSize="8.5">
            P {pitch > 0 ? '+' : ''}
            {pitch.toFixed(1)}° · R {roll.toFixed(1)}°
          </text>
        </g>
      </svg>
    </div>
  );
}
