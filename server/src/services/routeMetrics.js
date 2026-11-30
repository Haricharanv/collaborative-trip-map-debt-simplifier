const EARTH_RADIUS_KM = 6371;
const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

/**
 * Computes great-circle distance in kilometers between two [lng, lat] GeoJSON points.
 */
export function haversineKm(coordA, coordB) {
  if (!coordA || !coordB) return 0;
  const [lng1, lat1] = coordA;
  const [lng2, lat2] = coordB;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Computes spherical geographic centroid { lat, lng } for a collection of stops.
 */
export function computeCentroid(stops = []) {
  const coords = stops
    .map((s) => s.location?.coordinates)
    .filter((c) => Array.isArray(c) && c.length === 2);

  if (coords.length === 0) return null;

  let x = 0;
  let y = 0;
  let z = 0;

  for (const [lng, lat] of coords) {
    const rLat = toRad(lat);
    const rLng = toRad(lng);
    x += Math.cos(rLat) * Math.cos(rLng);
    y += Math.cos(rLat) * Math.sin(rLng);
    z += Math.sin(rLat);
  }

  x /= coords.length;
  y /= coords.length;
  z /= coords.length;

  const hyp = Math.sqrt(x * x + y * y);
  return {
    lat: Number(toDeg(Math.atan2(z, hyp)).toFixed(5)),
    lng: Number(toDeg(Math.atan2(y, x)).toFixed(5)),
  };
}

function pathDistanceKm(stops) {
  let km = 0;
  for (let i = 1; i < stops.length; i += 1) {
    km += haversineKm(stops[i - 1].location?.coordinates, stops[i].location?.coordinates);
  }
  return Number(km.toFixed(1));
}

/**
 * Computes per-day distances, total distance (km), and geographic centroid across trip stops.
 */
export function computeRouteMetrics(stops) {
  const byDay = new Map();
  for (const stop of stops) {
    if (!byDay.has(stop.dayNumber)) byDay.set(stop.dayNumber, []);
    byDay.get(stop.dayNumber).push(stop);
  }

  const dayDistancesKm = {};
  let totalDistanceKm = 0;

  for (const [day, dayStops] of byDay.entries()) {
    const dayKm = pathDistanceKm(dayStops);
    dayDistancesKm[day] = dayKm;
    totalDistanceKm += dayKm;
  }

  return {
    dayDistancesKm,
    totalDistanceKm: Number(totalDistanceKm.toFixed(1)),
    centroid: computeCentroid(stops),
  };
}

/**
 * Reorders a single day's stops via Nearest-Neighbor heuristic starting from the first stop.
 */
export function optimizeDayStopOrder(dayStops) {
  if (!Array.isArray(dayStops) || dayStops.length <= 2) {
    const km = pathDistanceKm(dayStops || []);
    return { ordered: dayStops || [], beforeKm: km, afterKm: km, savedKm: 0 };
  }

  const beforeKm = pathDistanceKm(dayStops);
  const remaining = dayStops.slice(1);
  const ordered = [dayStops[0]];

  while (remaining.length > 0) {
    const currentCoord = ordered[ordered.length - 1].location?.coordinates;
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < remaining.length; i += 1) {
      const dist = haversineKm(currentCoord, remaining[i].location?.coordinates);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }

  const afterKm = pathDistanceKm(ordered);
  const savedKm = Number(Math.max(0, beforeKm - afterKm).toFixed(1));
  return { ordered, beforeKm, afterKm, savedKm };
}
