import type { AircraftCategory, FlightCategoryWx } from '../types/aviation';

export const EMERGENCY_SQUAWKS: Record<string, { label: string; description: string }> = {
  '7500': { label: 'HIJACK', description: 'Unlawful Interference (Squawk 7500)' },
  '7600': { label: 'NORDO', description: 'Lost Radio Communications (Squawk 7600)' },
  '7700': { label: 'MAYDAY', description: 'General Emergency (Squawk 7700)' },
};

export function isEmergencySquawk(squawk: string): boolean {
  return squawk === '7500' || squawk === '7600' || squawk === '7700';
}

/** High-contrast cockpit altitude band color (emerald low -> cyan mid -> sky high -> amber ultra-high). */
export function getAltitudeColor(altitudeFt: number): string {
  if (altitudeFt < 2000) return '#94A3B8'; // Ground / final
  if (altitudeFt < 10000) return '#10B981'; // Low / terminal emerald
  if (altitudeFt < 20000) return '#2DD4BF'; // Climb teal
  if (altitudeFt < 30000) return '#38BDF8'; // Mid-cruise cyan
  if (altitudeFt < 38000) return '#0EA5E9'; // High-cruise azure
  return '#F59E0B'; // FL380+ high-altitude amber-gold
}

/** High-contrast speed color scale for flight trail rendering. */
export function getSpeedColor(speedKts: number): string {
  if (speedKts < 150) return '#94A3B8';
  if (speedKts < 260) return '#10B981';
  if (speedKts < 380) return '#38BDF8';
  if (speedKts < 480) return '#0EA5E9';
  return '#F59E0B';
}

export function getCategoryColor(category: AircraftCategory): string {
  switch (category) {
    case 'commercial':
      return '#38BDF8';
    case 'cargo':
      return '#F59E0B';
    case 'military':
      return '#EF4444';
    case 'ga':
      return '#10B981';
  }
}

export function getCategoryLabel(category: AircraftCategory): string {
  switch (category) {
    case 'commercial':
      return 'Commercial';
    case 'cargo':
      return 'Cargo';
    case 'military':
      return 'Military';
    case 'ga':
      return 'General Aviation';
  }
}

export function getFlightCategoryWxColor(cat: FlightCategoryWx): string {
  switch (cat) {
    case 'VFR':
      return '#10B981';
    case 'MVFR':
      return '#38BDF8';
    case 'IFR':
      return '#EF4444';
    case 'LIFR':
      return '#F59E0B';
  }
}

export function formatFlightLevel(altitudeFt: number): string {
  if (altitudeFt >= 18000) {
    return `FL${Math.round(altitudeFt / 100)
      .toString()
      .padStart(3, '0')}`;
  }
  return `${Math.round(altitudeFt).toLocaleString()} ft`;
}

export function formatUtcTime(timestampMs: number): string {
  const d = new Date(timestampMs);
  const hh = d.getUTCHours().toString().padStart(2, '0');
  const mm = d.getUTCMinutes().toString().padStart(2, '0');
  return `${hh}:${mm}Z`;
}

export function formatUtcTimeWithSec(timestampMs: number): string {
  const d = new Date(timestampMs);
  const hh = d.getUTCHours().toString().padStart(2, '0');
  const mm = d.getUTCMinutes().toString().padStart(2, '0');
  const ss = d.getUTCSeconds().toString().padStart(2, '0');
  return `${hh}:${mm}:${ss}Z`;
}

export function formatDurationMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

/** Standard ISA outside air temperature in Celsius at given pressure altitude. */
export function isaTempCelsius(altitudeFt: number): number {
  const clamped = Math.min(36089, Math.max(0, altitudeFt));
  return Math.round((15 - (clamped / 1000) * 1.98) * 10) / 10;
}

/** Convert TAS (kts) & OAT (°C) to Mach number. */
export function computeMach(tasKts: number, oatCelsius: number): number {
  const speedOfSoundKts = 38.967854 * Math.sqrt(Math.max(180, oatCelsius + 273.15));
  return Math.round((tasKts / speedOfSoundKts) * 1000) / 1000;
}

/** Approximate Indicated Airspeed (IAS) from True Airspeed (TAS) and altitude. */
export function tasToIas(tasKts: number, altitudeFt: number): number {
  // Density ratio approximation: IAS ≈ TAS / (1 + 0.02 * (alt / 1000))
  const factor = 1 + 0.0175 * (Math.max(0, altitudeFt) / 1000);
  return Math.round(tasKts / factor);
}
