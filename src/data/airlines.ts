export interface AirlineInfo {
  iata: string;
  icao: string;
  name: string;
  category?: 'commercial' | 'cargo';
}

export const AIRLINES: AirlineInfo[] = [
  // North America
  { iata: 'UA', icao: 'UAL', name: 'United Airlines' },
  { iata: 'DL', icao: 'DAL', name: 'Delta Air Lines' },
  { iata: 'AA', icao: 'AAL', name: 'American Airlines' },
  { iata: 'WN', icao: 'SWA', name: 'Southwest Airlines' },
  { iata: 'B6', icao: 'JBU', name: 'JetBlue Airways' },
  { iata: 'AS', icao: 'ASA', name: 'Alaska Airlines' },
  { iata: 'NK', icao: 'NKS', name: 'Spirit Airlines' },
  { iata: 'F9', icao: 'FFT', name: 'Frontier Airlines' },
  { iata: 'G4', icao: 'AAY', name: 'Allegiant Air' },
  { iata: 'HA', icao: 'HAL', name: 'Hawaiian Airlines' },
  { iata: 'SY', icao: 'SCX', name: 'Sun Country Airlines' },
  { iata: 'MX', icao: 'MXY', name: 'Breeze Airways' },
  { iata: 'XP', icao: 'VXP', name: 'Avelo Airlines' },
  { iata: 'OO', icao: 'SKW', name: 'SkyWest Airlines' },
  { iata: 'YX', icao: 'RPA', name: 'Republic Airways' },
  { iata: 'MQ', icao: 'ENY', name: 'Envoy Air' },
  { iata: 'OH', icao: 'JIA', name: 'PSA Airlines' },
  { iata: '9E', icao: 'EDV', name: 'Endeavor Air' },
  { iata: 'QX', icao: 'QXE', name: 'Horizon Air' },
  { iata: 'AC', icao: 'ACA', name: 'Air Canada' },
  { iata: 'WS', icao: 'WJA', name: 'WestJet' },
  { iata: 'PD', icao: 'POE', name: 'Porter Airlines' },
  { iata: 'TS', icao: 'TSC', name: 'Air Transat' },
  { iata: 'AM', icao: 'AMX', name: 'Aeromexico' },
  { iata: 'Y4', icao: 'VOI', name: 'Volaris' },
  { iata: 'VB', icao: 'VIV', name: 'VivaAerobus' },

  // Europe
  { iata: 'BA', icao: 'BAW', name: 'British Airways' },
  { iata: 'VS', icao: 'VIR', name: 'Virgin Atlantic' },
  { iata: 'LH', icao: 'DLH', name: 'Lufthansa' },
  { iata: 'AF', icao: 'AFR', name: 'Air France' },
  { iata: 'KL', icao: 'KLM', name: 'KLM Royal Dutch Airlines' },
  { iata: 'IB', icao: 'IBE', name: 'Iberia' },
  { iata: 'LX', icao: 'SWR', name: 'SWISS International' },
  { iata: 'OS', icao: 'AUA', name: 'Austrian Airlines' },
  { iata: 'SN', icao: 'BEL', name: 'Brussels Airlines' },
  { iata: 'AZ', icao: 'ITY', name: 'ITA Airways' },
  { iata: 'TP', icao: 'TAP', name: 'TAP Air Portugal' },
  { iata: 'EI', icao: 'EIN', name: 'Aer Lingus' },
  { iata: 'SK', icao: 'SAS', name: 'Scandinavian Airlines' },
  { iata: 'AY', icao: 'FIN', name: 'Finnair' },
  { iata: 'FI', icao: 'ICE', name: 'Icelandair' },
  { iata: 'LO', icao: 'LOT', name: 'LOT Polish Airlines' },
  { iata: 'TK', icao: 'THY', name: 'Turkish Airlines' },
  { iata: 'FR', icao: 'RYR', name: 'Ryanair' },
  { iata: 'U2', icao: 'EZY', name: 'easyJet' },
  { iata: 'W6', icao: 'WZZ', name: 'Wizz Air' },
  { iata: 'VY', icao: 'VLG', name: 'Vueling' },
  { iata: 'EW', icao: 'EWG', name: 'Eurowings' },
  { iata: 'DY', icao: 'NOZ', name: 'Norwegian Air Shuttle' },
  { iata: 'DE', icao: 'CFG', name: 'Condor' },
  { iata: 'A3', icao: 'AEE', name: 'Aegean Airlines' },
  { iata: 'UX', icao: 'AEA', name: 'Air Europa' },

  // Middle East & Africa
  { iata: 'EK', icao: 'UAE', name: 'Emirates' },
  { iata: 'QR', icao: 'QTR', name: 'Qatar Airways' },
  { iata: 'EY', icao: 'ETD', name: 'Etihad Airways' },
  { iata: 'SV', icao: 'SVA', name: 'Saudia' },
  { iata: 'LY', icao: 'ELY', name: 'El Al' },
  { iata: 'ET', icao: 'ETH', name: 'Ethiopian Airlines' },
  { iata: 'MS', icao: 'MSR', name: 'EgyptAir' },
  { iata: 'AT', icao: 'RAM', name: 'Royal Air Maroc' },
  { iata: 'SA', icao: 'SAA', name: 'South African Airways' },

  // Asia-Pacific
  { iata: 'SQ', icao: 'SIA', name: 'Singapore Airlines' },
  { iata: 'NH', icao: 'ANA', name: 'All Nippon Airways' },
  { iata: 'JL', icao: 'JAL', name: 'Japan Airlines' },
  { iata: 'CX', icao: 'CPA', name: 'Cathay Pacific' },
  { iata: 'KE', icao: 'KAL', name: 'Korean Air' },
  { iata: 'OZ', icao: 'AAR', name: 'Asiana Airlines' },
  { iata: 'BR', icao: 'EVA', name: 'EVA Air' },
  { iata: 'CI', icao: 'CAL', name: 'China Airlines' },
  { iata: 'JX', icao: 'SJX', name: 'STARLUX Airlines' },
  { iata: 'QF', icao: 'QFA', name: 'Qantas' },
  { iata: 'VA', icao: 'VOZ', name: 'Virgin Australia' },
  { iata: 'NZ', icao: 'ANZ', name: 'Air New Zealand' },
  { iata: 'AI', icao: 'AIC', name: 'Air India' },
  { iata: '6E', icao: 'IGO', name: 'IndiGo' },
  { iata: 'TG', icao: 'THA', name: 'Thai Airways' },
  { iata: 'MH', icao: 'MAS', name: 'Malaysia Airlines' },
  { iata: 'PR', icao: 'PAL', name: 'Philippine Airlines' },
  { iata: 'VN', icao: 'HVN', name: 'Vietnam Airlines' },
  { iata: 'CA', icao: 'CCA', name: 'Air China' },
  { iata: 'MU', icao: 'CES', name: 'China Eastern' },
  { iata: 'CZ', icao: 'CSN', name: 'China Southern' },
  { iata: 'FJ', icao: 'FJI', name: 'Fiji Airways' },

  // Latin America
  { iata: 'LA', icao: 'LAN', name: 'LATAM Airlines' },
  { iata: 'JJ', icao: 'TAM', name: 'LATAM Brasil' },
  { iata: 'CM', icao: 'CMP', name: 'Copa Airlines' },
  { iata: 'AV', icao: 'AVA', name: 'Avianca' },
  { iata: 'AD', icao: 'AZU', name: 'Azul Brazilian Airlines' },
  { iata: 'G3', icao: 'GLO', name: 'GOL Linhas Aéreas' },

  // Cargo
  { iata: 'FX', icao: 'FDX', name: 'FedEx Express', category: 'cargo' },
  { iata: '5X', icao: 'UPS', name: 'UPS Airlines', category: 'cargo' },
  { iata: 'CV', icao: 'CLX', name: 'Cargolux', category: 'cargo' },
  { iata: '5Y', icao: 'GTI', name: 'Atlas Air', category: 'cargo' },
  { iata: 'D0', icao: 'DHK', name: 'DHL Air UK', category: 'cargo' },
  { iata: 'LH', icao: 'GEC', name: 'Lufthansa Cargo', category: 'cargo' },
  { iata: 'K4', icao: 'CKS', name: 'Kalitta Air', category: 'cargo' },
  { iata: 'GB', icao: 'ABX', name: 'ABX Air', category: 'cargo' },
];

export const AIRLINE_BY_ICAO: Record<string, AirlineInfo> = Object.fromEntries(
  AIRLINES.map((a) => [a.icao, a])
);

export const AIRLINE_BY_IATA: Record<string, AirlineInfo> = Object.fromEntries(
  AIRLINES.map((a) => [a.iata, a])
);

/**
 * Expands a user-entered flight query (like "UA 123", "DL0045", "WN200", "UAL123", "N650GA")
 * into prioritized ICAO callsigns, tail registrations, and hex candidates for worldwide ADS-B lookup.
 */
export function buildFlightSearchCandidates(rawQuery: string): {
  callsigns: string[];
  registrations: string[];
  hexes: string[];
} {
  const cleaned = rawQuery.trim().toUpperCase().replace(/\s+/g, '');
  const callsigns = new Set<string>();
  const registrations = new Set<string>();
  const hexes = new Set<string>();

  if (!cleaned) return { callsigns: [], registrations: [], hexes: [] };

  // 6-char hex ICAO24 address
  if (/^[0-9A-F]{6}$/.test(cleaned)) {
    hexes.add(cleaned.toLowerCase());
  }

  // Registration patterns (e.g., N12345, G-XWBA, D-ABYA, C-GEGI, 9V-SGA, VH-ZNA, JA899A)
  if (
    /^N[0-9][0-9A-Z]{1,4}$/.test(cleaned) ||
    /^[A-Z0-9]{1,2}-[A-Z0-9]{3,5}$/.test(cleaned)
  ) {
    registrations.add(cleaned);
    callsigns.add(cleaned.replace(/-/g, ''));
  }

  // Check IATA 2-char prefix + flight number (e.g., UA123, B612, 6E402, 5X204, DL0082)
  const iataMatch = cleaned.match(/^([A-Z0-9]{2})0*(\d{1,4}[A-Z]?)$/);
  if (iataMatch) {
    const [, iata, num] = iataMatch;
    const airline = AIRLINE_BY_IATA[iata];
    if (airline) {
      callsigns.add(`${airline.icao}${num}`);
      // Also try padded 3-digit & 4-digit variants for airlines that transmit leading zeros
      if (/^\d+$/.test(num) && num.length < 3) {
        callsigns.add(`${airline.icao}${num.padStart(3, '0')}`);
      }
    }
  }

  // Check ICAO 3-char prefix + flight number (e.g., UAL0123 -> UAL123 & UAL0123)
  const icaoMatch = cleaned.match(/^([A-Z]{3})0*(\d{1,4}[A-Z]?)$/);
  if (icaoMatch) {
    const [, icao, num] = icaoMatch;
    callsigns.add(`${icao}${num}`);
    callsigns.add(cleaned);
  }

  // Always include raw alphanumeric token as callsign and registration fallback
  callsigns.add(cleaned);
  if (cleaned.length >= 4 && cleaned.length <= 8) {
    registrations.add(cleaned);
  }

  return {
    callsigns: Array.from(callsigns),
    registrations: Array.from(registrations),
    hexes: Array.from(hexes),
  };
}
