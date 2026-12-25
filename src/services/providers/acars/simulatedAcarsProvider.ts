import type {
  AcarsMessage,
  AcarsProtocol,
  AircraftState,
  ProviderConfigState,
} from '../../../types/aviation';
import { formatFlightLevel, formatUtcTime } from '../../../utils/aviation';
import type { AcarsDataProvider } from '../types';
import { decodeAcarsMessage } from './acarsParser';

const VHF_FREQS = ['131.550', '131.725', '131.450', '130.025', '131.825'];
const VDL2_FREQS = ['136.975', '136.650', '136.775'];
const STATIONS = [
  'US-SFO-ARINC',
  'US-JFK-SITA',
  'UK-LHR-VDL2',
  'EU-FRA-SITA',
  'NAT-SHANWICK-SAT',
  'NAT-GANDER-HFDL',
  'AE-DXB-SITA',
  'SG-SIN-VDL2',
  'JP-HND-ARINC',
];

let msgCounter = 1000;
const messageRingBuffer: AcarsMessage[] = [];
let seeded = false;

function formatAcarsLatLon(lat: number, lon: number): string {
  const latStr = `${lat >= 0 ? 'N' : 'S'}${Math.abs(lat).toFixed(1).replace('.', '')}`;
  const lonStr = `${lon >= 0 ? 'E' : 'W'}${Math.abs(lon).toFixed(1).padStart(5, '0').replace('.', '')}`;
  return `${latStr}${lonStr}`;
}

function buildMessageForAircraft(ac: AircraftState, timestamp: number, templateIdx?: number): AcarsMessage {
  msgCounter += 1;
  const fl = Math.max(100, Math.round(ac.altitudeFt / 100));
  const flStr = `FL${fl.toString().padStart(3, '0')}`;
  const hhmm = formatUtcTime(timestamp).replace(':', '');
  const posToken = formatAcarsLatLon(ac.lat, ac.lon);
  const fobKlb = (24 + (1 - ac.progress) * 95).toFixed(1);
  const pick = templateIdx ?? (msgCounter % 11);

  let label = '15';
  let protocol: AcarsProtocol = 'ACARS_VHF';
  let direction: 'UPLINK' | 'DOWNLINK' = 'DOWNLINK';
  let rawText = '';

  // Prioritize emergency message if aircraft is squawking 7500/7600/7700
  if (ac.squawk === '7700' && (templateIdx === 0 || msgCounter % 5 === 0)) {
    label = '80';
    protocol = 'SATCOM';
    direction = 'DOWNLINK';
    rawText = `/DISPATCH PRIORITY MEDLINK / ${ac.callsign} ${ac.originIcao}-${ac.destinationIcao} SQK 7700 MEDICAL DIVERSION REQUESTED POS ${posToken} ${flStr} REQ PRIORITY HANDLING AND EMS ON STAND`;
  } else {
    switch (pick) {
      case 0:
        label = 'B6';
        protocol = 'CPDLC';
        direction = 'UPLINK';
        rawText = `/CPDLC FANS-1A/ CLIMB TO AND MAINTAIN FL${Math.min(410, fl + 20)} PROCEED DIRECT TO ${ac.nextWaypoint} REPORT PASSING ${flStr}`;
        break;
      case 1:
        label = '44';
        protocol = 'VDL2';
        direction = 'DOWNLINK';
        rawText = `AMDAR ${ac.callsign} POS ${posToken} ${flStr} ${ac.windDirDeg.toString().padStart(3, '0')}/${ac.windSpeedKts.toString().padStart(2, '0')}KT SAT ${ac.oatCelsius < 0 ? 'M' : 'P'}${Math.abs(Math.round(ac.oatCelsius))}C EDR ${(0.12 + (msgCounter % 4) * 0.11).toFixed(2)} MOD CHOP`;
        break;
      case 2:
        label = 'QA';
        protocol = 'ACARS_VHF';
        direction = 'DOWNLINK';
        rawText = `OOOI ${ac.originIcao} OUT ${hhmm} GATE B${12 + (msgCounter % 28)} FOB ${fobKlb} KLB DEST ${ac.destinationIcao}`;
        break;
      case 3:
        label = 'QB';
        protocol = 'ACARS_VHF';
        direction = 'DOWNLINK';
        rawText = `OOOI ${ac.originIcao} OFF ${hhmm} RWY 28R FOB ${fobKlb} KLB ETA ${ac.destinationIcao} ${formatUtcTime(ac.schedule.estimatedArrUtc)}`;
        break;
      case 4:
        label = 'H1';
        protocol = 'VDL2';
        direction = 'DOWNLINK';
        rawText = `#CFBE/ATA 21-31 PACK 1 TEMP REG FAULT CLASS 2 ECAM ADVISORY - SYSTEM OPERATING ON STBY CHANNEL FOB ${fobKlb} KLB`;
        break;
      case 5:
        label = '5U';
        protocol = 'VDL2';
        direction = 'UPLINK';
        rawText = `WX UPLINK ${ac.destinationIcao} METAR ${hhmm} ${ac.windDirDeg.toString().padStart(3, '0')}/${Math.min(35, Math.round(ac.windSpeedKts / 3)).toString().padStart(2, '0')}KT 6SM BKN022 08/04 Q1014 // PIREP ${flStr} LGT TURB`;
        break;
      case 6:
        label = 'AA';
        protocol = 'CPDLC';
        direction = 'UPLINK';
        rawText = `/OCEANIC CLR/ ${ac.callsign} CLEARED DIRECT TO ${ac.nextWaypoint} MAINTAIN ${flStr} M0.${Math.round(ac.mach * 100)} CONTACT SHANWICK 127.650`;
        break;
      case 7:
        label = '15';
        protocol = 'SATCOM';
        direction = 'DOWNLINK';
        rawText = `POS RPT ${ac.callsign} ${posToken} ${hhmm} ${flStr} M0.${Math.round(ac.mach * 100)} ${ac.windDirDeg.toString().padStart(3, '0')}/${ac.windSpeedKts.toString().padStart(2, '0')}KT SAT ${Math.round(ac.oatCelsius)}C NEXT ${ac.nextWaypoint} ${ac.nextWaypointDistNm}NM`;
        break;
      case 8:
        label = '80';
        protocol = 'ACARS_VHF';
        direction = 'UPLINK';
        rawText = `/OPS DISP/ ${ac.callsign} GATE ASSIGNED ${ac.destinationIata} T4-C${14 + (msgCounter % 18)} CONN PAX 14 ON TIME - ADVISE FUEL BURN AT ${ac.nextWaypoint}`;
        break;
      case 9:
        label = 'QC';
        protocol = 'ACARS_VHF';
        direction = 'DOWNLINK';
        rawText = `OOOI ${ac.destinationIcao} ON ${hhmm} RWY 27L FOB ${(11.2 + (msgCounter % 6)).toFixed(1)} KLB AUTO-BRAKE LOW`;
        break;
      default:
        label = 'H1';
        protocol = msgCounter % 2 === 0 ? 'HFDL' : 'SATCOM';
        direction = 'DOWNLINK';
        rawText = `#M1B/ATA 34-43 TCAS RA INHIBIT CLEARED / ADS-C CONTRACT ACTIVE ${posToken} ${formatFlightLevel(ac.altitudeFt)} GS ${ac.groundSpeedKts}KT`;
        break;
    }
  }

  const decoded = decodeAcarsMessage(label, rawText);
  const proto: AcarsProtocol = protocol;
  const frequencyMhz =
    proto === 'VDL2'
      ? VDL2_FREQS[msgCounter % VDL2_FREQS.length]
      : proto === 'SATCOM' || proto === 'CPDLC'
      ? 'SATCOM 1545.125'
      : proto === 'HFDL'
      ? '11.384 HF'
      : VHF_FREQS[msgCounter % VHF_FREQS.length];

  return {
    id: `acars-${timestamp}-${msgCounter}`,
    timestamp,
    protocol,
    category: decoded.category,
    direction,
    icao24: ac.icao24,
    registration: ac.registration,
    flightId: ac.callsign,
    airlineName: ac.airlineName,
    label,
    labelDescription: decoded.labelDescription,
    blockId: String.fromCharCode(65 + (msgCounter % 26)),
    frequencyMhz,
    stationId: STATIONS[msgCounter % STATIONS.length],
    signalDbfs: Number((-18.5 - (msgCounter % 19) * 0.7).toFixed(1)),
    rawText,
    summary: decoded.summary,
    parsedFields: decoded.parsedFields,
    isFaultOrAlert: decoded.isFaultOrAlert,
  };
}

export const simulatedAcarsProvider: AcarsDataProvider = {
  id: 'simulator',
  name: 'Synchronized ACARS / CPDLC Simulator',
  isConfigured: () => true,

  async fetchMessages(
    _config: ProviderConfigState,
    activeAircraft: AircraftState[]
  ): Promise<AcarsMessage[]> {
    if (activeAircraft.length === 0) return [...messageRingBuffer];
    const now = Date.now();

    if (!seeded) {
      seeded = true;
      // Seed 28 rich historical messages across diverse tracked flights & categories
      const emergencyAc = activeAircraft.find(
        (a) => a.squawk === '7700' || a.squawk === '7600' || a.squawk === '7500'
      );
      if (emergencyAc) {
        messageRingBuffer.unshift(buildMessageForAircraft(emergencyAc, now - 45_000, 0));
      }
      for (let i = 0; i < Math.min(28, activeAircraft.length); i++) {
        const ac = activeAircraft[i];
        const ts = now - (28 - i) * 19_000;
        messageRingBuffer.unshift(buildMessageForAircraft(ac, ts, i % 11));
      }
      messageRingBuffer.sort((a, b) => b.timestamp - a.timestamp);
    } else {
      // Emit 1-2 fresh synchronized messages on each poll tick
      const count = 1 + (msgCounter % 2);
      for (let i = 0; i < count; i++) {
        const idx = (msgCounter * 7 + i * 13) % activeAircraft.length;
        const ac = activeAircraft[idx];
        messageRingBuffer.unshift(buildMessageForAircraft(ac, now - i * 400));
      }
      if (messageRingBuffer.length > 180) {
        messageRingBuffer.length = 180;
      }
    }

    return [...messageRingBuffer];
  },
};
