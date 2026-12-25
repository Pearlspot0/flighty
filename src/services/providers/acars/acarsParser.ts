import type {
  AcarsCategory,
  ParsedAcarsField,
} from '../../../types/aviation';

export interface AcarsLabelMeta {
  code: string;
  description: string;
  category: AcarsCategory;
}

export const ACARS_LABEL_CATALOG: Record<string, AcarsLabelMeta> = {
  H1: { code: 'H1', description: 'Message to/from Terminal / Maintenance / FMC', category: 'OPS_MAINT' },
  Q0: { code: 'Q0', description: 'ACARS Link Test / Squitter', category: 'OPS_MAINT' },
  QA: { code: 'QA', description: 'OOOI — OUT (Gate Departure)', category: 'OOOI' },
  QB: { code: 'QB', description: 'OOOI — OFF (Wheels Up / Airborne)', category: 'OOOI' },
  QC: { code: 'QC', description: 'OOOI — ON (Touchdown)', category: 'OOOI' },
  QD: { code: 'QD', description: 'OOOI — IN (Gate Arrival)', category: 'OOOI' },
  '10': { code: '10', description: 'OOOI / Automated Flight Movement Report', category: 'OOOI' },
  '15': { code: '15', description: 'General Aviation / Position & ETA Report', category: 'CLEARANCE_POS' },
  '5U': { code: '5U', description: 'Weather Request / METAR-TAF-PIREP Uplink', category: 'WEATHER' },
  '44': { code: '44', description: 'AMDAR / Turbulence & Upper Winds Report', category: 'WEATHER' },
  '80': { code: '80', description: 'Airline Ops / Free-Text Dispatch Message', category: 'OPS_MAINT' },
  B6: { code: 'B6', description: 'FANS-1/A CPDLC Route Clearance / ATC Uplink', category: 'CLEARANCE_POS' },
  AA: { code: 'AA', description: 'ATC Oceanic Clearance / ADS-C Position', category: 'CLEARANCE_POS' },
  SA: { code: 'SA', description: 'Media Advisory / SATCOM-VHF Handover', category: 'OPS_MAINT' },
};

export function decodeAcarsMessage(
  label: string,
  rawText: string
): {
  category: AcarsCategory;
  labelDescription: string;
  summary: string;
  parsedFields: ParsedAcarsField[];
  isFaultOrAlert: boolean;
} {
  const upperLabel = label.toUpperCase();
  const meta = ACARS_LABEL_CATALOG[upperLabel] ?? {
    code: upperLabel,
    description: 'General ACARS Data Link Frame',
    category: 'OPS_MAINT' as AcarsCategory,
  };

  const fields: ParsedAcarsField[] = [];
  let isFaultOrAlert = false;
  let summary = rawText.replace(/\s+/g, ' ').trim().slice(0, 110);

  // 1. OOOI parsing
  const oooiMatch = rawText.match(/\b(OUT|OFF|ON|IN)\s+(\d{4}Z?)/i);
  const fobMatch = rawText.match(/\bFOB\s+(\d+(?:\.\d+)?)\s*(T|KLB|KG|LB)?/i);
  const gateMatch = rawText.match(/\bGATE\s+([A-Z0-9]+)/i);
  const rwyMatch = rawText.match(/\bRWY\s+(\d{2}[LRC]?)/i);
  if (oooiMatch) {
    fields.push({ label: 'OOOI Event', value: `${oooiMatch[1].toUpperCase()} @ ${oooiMatch[2]}`, severity: 'info' });
    if (gateMatch) fields.push({ label: 'Gate', value: gateMatch[1] });
    if (rwyMatch) fields.push({ label: 'Runway', value: rwyMatch[1] });
    if (fobMatch) fields.push({ label: 'Fuel On Board', value: `${fobMatch[1]} ${fobMatch[2] ?? 'KLB'}` });
    summary = `OOOI ${oooiMatch[1].toUpperCase()} recorded at ${oooiMatch[2]}${fobMatch ? ` • FOB ${fobMatch[1]}${fobMatch[2] ?? ''}` : ''}`;
  }

  // 2. Maintenance / ATA fault code parsing
  const ataMatch = rawText.match(/\bATA\s*(\d{2}-\d{2})\b/i);
  const faultMatch = rawText.match(/\b(FAULT|DEGRADED|ECAM|EICAS|MEL|PACK|HYD|BLEED|GEN|MEDICAL|MAYDAY|PAN-PAN)\b/i);
  if (ataMatch || faultMatch) {
    isFaultOrAlert = true;
    if (ataMatch) {
      fields.push({ label: 'ATA Chapter', value: `ATA ${ataMatch[1]}`, severity: 'warning' });
    }
    if (/MAYDAY|MEDICAL|DIVERT|7700/i.test(rawText)) {
      fields.push({ label: 'Priority', value: 'EMERGENCY / PRIORITY OPS', severity: 'critical' });
    } else if (faultMatch) {
      fields.push({ label: 'System Status', value: `${faultMatch[1].toUpperCase()} Advisory`, severity: 'warning' });
    }
  }

  // 3. Weather / PIREP / AMDAR / METAR parsing
  const flMatch = rawText.match(/\bFL(\d{3})\b/);
  const windMatch = rawText.match(/\b(\d{3})\/(\d{2,3})KT\b/);
  const edrMatch = rawText.match(/\bEDR\s*(0\.\d{2})\b/i);
  const tempMatch = rawText.match(/\b(?:SAT|OAT|TEMP)\s*([MP+-]?\d{1,2})C?\b/i);
  if (flMatch) fields.push({ label: 'Flight Level', value: `FL${flMatch[1]}` });
  if (windMatch) fields.push({ label: 'Wind Vector', value: `${windMatch[1]}° / ${windMatch[2]} kt` });
  if (tempMatch) fields.push({ label: 'Static Air Temp', value: `${tempMatch[1].replace('M', '-')}°C` });
  if (edrMatch) {
    const edr = parseFloat(edrMatch[1]);
    const sev = edr >= 0.45 ? 'critical' : edr >= 0.25 ? 'warning' : 'normal';
    const turbLabel = edr >= 0.45 ? 'SEVERE' : edr >= 0.25 ? 'MODERATE' : 'LIGHT';
    fields.push({ label: 'Turbulence (EDR)', value: `${edr.toFixed(2)} (${turbLabel})`, severity: sev });
    if (edr >= 0.45) isFaultOrAlert = true;
  }

  // 4. CPDLC & Position reports
  const posMatch = rawText.match(/\b([NS]\d{2,4}\.?\d?[EW]\d{3,5}\.?\d?|\d{2}N\d{3}W)\b/);
  const directMatch = rawText.match(/\b(?:DIRECT TO|DCT|PROCEED DIRECT)\s+([A-Z0-9]{3,5})\b/i);
  const climbMatch = rawText.match(/\b(CLIMB TO AND MAINTAIN|DESCEND TO AND MAINTAIN|MAINTAIN)\s+(FL\d{3}|\d{4,5}FT)\b/i);
  const freqMatch = rawText.match(/\bCONTACT\s+([A-Z\s]+?)\s+(\d{3}\.\d{2,3})\b/i);

  if (posMatch) fields.push({ label: 'Reported Position', value: posMatch[1] });
  if (directMatch) {
    fields.push({ label: 'Cleared Direct', value: directMatch[1], severity: 'info' });
    summary = `CPDLC Clearance: Proceed direct ${directMatch[1]}${climbMatch ? ` • ${climbMatch[1]} ${climbMatch[2]}` : ''}`;
  }
  if (climbMatch) {
    fields.push({ label: 'Altitude Clearance', value: `${climbMatch[1]} ${climbMatch[2]}`, severity: 'info' });
    if (!directMatch) summary = `CPDLC: ${climbMatch[1]} ${climbMatch[2]}`;
  }
  if (freqMatch) {
    fields.push({ label: 'ATC Frequency Handoff', value: `${freqMatch[1].trim()} ${freqMatch[2]} MHz`, severity: 'info' });
  }

  if (fields.length === 0) {
    fields.push({ label: 'Frame Type', value: meta.description });
  }

  return {
    category: meta.category,
    labelDescription: meta.description,
    summary,
    parsedFields: fields,
    isFaultOrAlert,
  };
}
