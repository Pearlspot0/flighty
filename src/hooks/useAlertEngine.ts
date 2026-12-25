import { useEffect, useRef } from 'react';
import { useFlightyStore } from '../store/useFlightyStore';
import type { AircraftState } from '../types/aviation';
import { EMERGENCY_SQUAWKS } from '../utils/aviation';
import { haversineDistanceNm } from '../utils/geo';
import { playAvionicsChime } from '../utils/sound';

/**
 * Evaluates user-defined alerting rules (emergency squawks, tail watchlist,
 * geofence entry, and airline fleet departures) against incoming ADS-B aircraft states.
 */
export function useAlertEngine(aircraft: AircraftState[]) {
  const alertRules = useFlightyStore((s) => s.alertRules);
  const pushTriggeredAlert = useFlightyStore((s) => s.pushTriggeredAlert);
  const soundEnabled = useFlightyStore((s) => s.providerConfig.soundAlertsEnabled);

  // Track already-fired keys so alerts fire once per condition instead of spamming every poll
  const firedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (aircraft.length === 0) return;
    const now = Date.now();

    for (const rule of alertRules) {
      if (!rule.enabled) continue;

      for (const ac of aircraft) {
        if (rule.type === 'EMERGENCY_SQUAWK') {
          const watchCodes = rule.squawks ?? ['7500', '7600', '7700'];
          if (watchCodes.includes(ac.squawk)) {
            const key = `${rule.id}:${ac.icao24}:${ac.squawk}`;
            if (!firedKeysRef.current.has(key)) {
              firedKeysRef.current.add(key);
              const meta = EMERGENCY_SQUAWKS[ac.squawk];
              pushTriggeredAlert({
                id: `alt-${now}-${ac.icao24}-${ac.squawk}`,
                ruleId: rule.id,
                ruleName: rule.name,
                type: 'EMERGENCY_SQUAWK',
                severity: 'critical',
                timestamp: now,
                icao24: ac.icao24,
                callsign: ac.callsign,
                registration: ac.registration,
                message: `${ac.callsign} (${ac.registration}) transmitting SQUAWK ${ac.squawk} — ${meta?.description ?? 'Emergency Alert'}`,
                acknowledged: false,
              });
              if (soundEnabled) playAvionicsChime('critical');
            }
          }
        } else if (rule.type === 'TAIL_WATCH' && rule.tailNumbers?.length) {
          const matched = rule.tailNumbers.some(
            (t) =>
              t.trim().toUpperCase() === ac.registration.toUpperCase() ||
              t.trim().toUpperCase() === ac.callsign.toUpperCase()
          );
          if (matched) {
            const key = `${rule.id}:${ac.icao24}`;
            if (!firedKeysRef.current.has(key)) {
              firedKeysRef.current.add(key);
              pushTriggeredAlert({
                id: `alt-${now}-${ac.icao24}-tail`,
                ruleId: rule.id,
                ruleName: rule.name,
                type: 'TAIL_WATCH',
                severity: 'info',
                timestamp: now,
                icao24: ac.icao24,
                callsign: ac.callsign,
                registration: ac.registration,
                message: `Watched airframe ${ac.registration} (${ac.aircraftModel}) active en route ${ac.originIata} → ${ac.destinationIata}`,
                acknowledged: false,
              });
            }
          }
        } else if (rule.type === 'GEOFENCE' && rule.geofence) {
          const distNm = haversineDistanceNm(
            ac.lat,
            ac.lon,
            rule.geofence.lat,
            rule.geofence.lon
          );
          const key = `${rule.id}:${ac.icao24}`;
          if (distNm <= rule.geofence.radiusNm) {
            if (!firedKeysRef.current.has(key)) {
              firedKeysRef.current.add(key);
              pushTriggeredAlert({
                id: `alt-${now}-${ac.icao24}-geo`,
                ruleId: rule.id,
                ruleName: rule.name,
                type: 'GEOFENCE',
                severity: 'warning',
                timestamp: now,
                icao24: ac.icao24,
                callsign: ac.callsign,
                registration: ac.registration,
                message: `${ac.callsign} entered ${rule.geofence.label} (${Math.round(distNm)} NM from center, FL${Math.round(ac.altitudeFt / 100)})`,
                acknowledged: false,
              });
            }
          } else {
            firedKeysRef.current.delete(key);
          }
        } else if (rule.type === 'AIRLINE_FLEET' && rule.airlineIcao) {
          if (ac.airlineIcao.toUpperCase() === rule.airlineIcao.toUpperCase()) {
            const key = `${rule.id}:${ac.icao24}`;
            if (!firedKeysRef.current.has(key)) {
              firedKeysRef.current.add(key);
              pushTriggeredAlert({
                id: `alt-${now}-${ac.icao24}-flt`,
                ruleId: rule.id,
                ruleName: rule.name,
                type: 'AIRLINE_FLEET',
                severity: 'info',
                timestamp: now,
                icao24: ac.icao24,
                callsign: ac.callsign,
                registration: ac.registration,
                message: `${ac.airlineName} flight ${ac.callsign} tracked (${ac.originIata} → ${ac.destinationIata}, ${ac.phase})`,
                acknowledged: false,
              });
            }
          }
        }
      }
    }
  }, [aircraft, alertRules, pushTriggeredAlert, soundEnabled]);
}
