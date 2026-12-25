const EARTH_RADIUS_NM = 3440.065;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Haversine great-circle distance in nautical miles. */
export function haversineDistanceNm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_NM * c;
}

/** Initial true bearing (0-359.9 deg) from point 1 to point 2. */
export function computeBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const lambda1 = lon1 * DEG_TO_RAD;
  const lambda2 = lon2 * DEG_TO_RAD;
  const y = Math.sin(lambda2 - lambda1) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(lambda2 - lambda1);
  const theta = Math.atan2(y, x);
  return (theta * RAD_TO_DEG + 360) % 360;
}

/** Spherical linear interpolation (SLERP) along great-circle path for t in [0, 1]. */
export function interpolateGreatCircle(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  t: number
): { lat: number; lon: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const phi1 = lat1 * DEG_TO_RAD;
  const lambda1 = lon1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const lambda2 = lon2 * DEG_TO_RAD;

  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((phi2 - phi1) / 2) ** 2 +
          Math.cos(phi1) *
            Math.cos(phi2) *
            Math.sin((lambda2 - lambda1) / 2) ** 2
      )
    );

  if (d < 1e-6) {
    return { lat: lat1, lon: lon1 };
  }

  const A = Math.sin((1 - clamped) * d) / Math.sin(d);
  const B = Math.sin(clamped * d) / Math.sin(d);

  const x =
    A * Math.cos(phi1) * Math.cos(lambda1) +
    B * Math.cos(phi2) * Math.cos(lambda2);
  const y =
    A * Math.cos(phi1) * Math.sin(lambda1) +
    B * Math.cos(phi2) * Math.sin(lambda2);
  const z = A * Math.sin(phi1) + B * Math.sin(phi2);

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD_TO_DEG;
  const lon = Math.atan2(y, x) * RAD_TO_DEG;

  return { lat, lon };
}

/**
 * Generates a list of [lon, lat] points along a great-circle arc.
 * Splits cleanly across the antimeridian (±180° longitude) into MultiLineString segments
 * so MapLibre never draws ugly horizontal wrap-around streaks across the map.
 */
export function generateGreatCircleSegments(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  steps = 64
): [number, number][][] {
  const segments: [number, number][][] = [];
  let current: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const pt = interpolateGreatCircle(lat1, lon1, lat2, lon2, i / steps);
    const coord: [number, number] = [pt.lon, pt.lat];

    if (current.length > 0) {
      const prevLon = current[current.length - 1][0];
      if (Math.abs(coord[0] - prevLon) > 180) {
        segments.push(current);
        current = [coord];
        continue;
      }
    }
    current.push(coord);
  }

  if (current.length > 0) {
    segments.push(current);
  }
  return segments;
}

/** Generates a geodesic circle polygon ([lon, lat][]) for geofence visualization. */
export function createGeofenceCircle(
  centerLat: number,
  centerLon: number,
  radiusNm: number,
  points = 64
): [number, number][] {
  const coords: [number, number][] = [];
  const angularDist = radiusNm / EARTH_RADIUS_NM;
  const latRad = centerLat * DEG_TO_RAD;
  const lonRad = centerLon * DEG_TO_RAD;

  for (let i = 0; i <= points; i++) {
    const bearing = (i / points) * 2 * Math.PI;
    const destLat = Math.asin(
      Math.sin(latRad) * Math.cos(angularDist) +
        Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const destLon =
      lonRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(latRad),
        Math.cos(angularDist) - Math.sin(latRad) * Math.sin(destLat)
      );
    let lonDeg = destLon * RAD_TO_DEG;
    if (lonDeg > 180) lonDeg -= 360;
    if (lonDeg < -180) lonDeg += 360;
    coords.push([lonDeg, destLat * RAD_TO_DEG]);
  }
  return coords;
}

export function formatCoord(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(3)}°${latDir} ${Math.abs(lon).toFixed(3)}°${lonDir}`;
}
