import type {
  AcarsMessage,
  AcarsProtocol,
  AircraftState,
  ProviderConfigState,
} from '../../../types/aviation';
import type { AcarsDataProvider } from '../types';
import { decodeAcarsMessage } from './acarsParser';

interface AirframesRawMessage {
  id?: string | number;
  timestamp?: string | number;
  tail?: string;
  flight?: string;
  icao?: string;
  label?: string;
  block_id?: string;
  freq?: number | string;
  station_id?: string;
  level?: number;
  text?: string;
  source?: { type?: string };
}

export const airframesAcarsProvider: AcarsDataProvider = {
  id: 'airframes',
  name: 'Airframes.io / Local ACARS Bridge',
  isConfigured: (config) => Boolean(config.airframesApiKey.trim()),

  async fetchMessages(
    config: ProviderConfigState,
    _activeAircraft: AircraftState[]
  ): Promise<AcarsMessage[]> {
    const apiKey = config.airframesApiKey.trim();
    if (!apiKey) {
      throw new Error('AIRFRAMES_API_KEY is not configured');
    }

    const baseUrl =
      import.meta.env.VITE_AIRFRAMES_API_URL || 'https://api.airframes.io/messages';
    const res = await fetch(`${baseUrl}?limit=50`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      throw new Error(`Airframes.io API returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as AirframesRawMessage[] | { messages?: AirframesRawMessage[] };
    const list = Array.isArray(data) ? data : data.messages ?? [];
    if (list.length === 0) {
      throw new Error('Airframes.io returned 0 messages');
    }

    return list.map((m, idx) => {
      const label = (m.label || 'H1').toUpperCase();
      const rawText = (m.text || '').trim() || '[EMPTY ACARS FRAME]';
      const decoded = decodeAcarsMessage(label, rawText);
      const srcType = (m.source?.type || '').toUpperCase();
      let protocol: AcarsProtocol = 'ACARS_VHF';
      if (srcType.includes('VDL')) protocol = 'VDL2';
      else if (srcType.includes('SAT') || srcType.includes('JAERO')) protocol = 'SATCOM';
      else if (srcType.includes('HFDL')) protocol = 'HFDL';
      else if (label === 'B6' || label === 'AA' || rawText.includes('CPDLC')) protocol = 'CPDLC';

      const ts =
        typeof m.timestamp === 'number'
          ? m.timestamp > 1e12
            ? m.timestamp
            : m.timestamp * 1000
          : m.timestamp
          ? Date.parse(m.timestamp)
          : Date.now() - idx * 5000;

      return {
        id: String(m.id ?? `af-${ts}-${idx}`),
        timestamp: Number.isFinite(ts) ? ts : Date.now(),
        protocol,
        category: decoded.category,
        direction: label === 'B6' || label === '5U' ? 'UPLINK' : 'DOWNLINK',
        icao24: m.icao?.toLowerCase(),
        registration: m.tail || 'UNKNOWN',
        flightId: (m.flight || m.tail || 'N/A').trim(),
        label,
        labelDescription: decoded.labelDescription,
        blockId: m.block_id || 'A',
        frequencyMhz: m.freq ? String(m.freq) : '131.550',
        stationId: m.station_id || 'AIRFRAMES-NET',
        signalDbfs: typeof m.level === 'number' ? m.level : -16.0,
        rawText,
        summary: decoded.summary,
        parsedFields: decoded.parsedFields,
        isFaultOrAlert: decoded.isFaultOrAlert,
      };
    });
  },
};
