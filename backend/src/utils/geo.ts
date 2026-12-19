export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteResult {
  coordinates: [number, number][]; // [lat, lng] pairs for Leaflet
  distanceKm: number;
  etaMinutes: number;
  source: 'osrm' | 'haversine-fallback';
}

const EARTH_RADIUS_KM = 6371;
const URBAN_AVG_SPEED_KMH = 26;

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function haversineDistanceKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function estimateEtaMinutes(distanceKm: number, prepBufferMinutes = 4): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return prepBufferMinutes;
  const travelMinutes = (distanceKm / URBAN_AVG_SPEED_KMH) * 60;
  return Math.max(2, Math.round(travelMinutes + prepBufferMinutes));
}

function buildStraightFallback(waypoints: LatLng[]): RouteResult {
  let totalKm = 0;
  for (let i = 1; i < waypoints.length; i += 1) {
    totalKm += haversineDistanceKm(waypoints[i - 1], waypoints[i]);
  }
  const roundedKm = Math.round(totalKm * 100) / 100;
  return {
    coordinates: waypoints.map((p) => [p.lat, p.lng]),
    distanceKm: roundedKm,
    etaMinutes: estimateEtaMinutes(roundedKm, 3),
    source: 'haversine-fallback',
  };
}

/**
 * SSRF-safe server-side route computation using public OSRM with numeric-only coordinates.
 * Automatically falls back to Haversine road-factor estimate if OSRM is unreachable or times out.
 */
export async function computeDrivingRoute(waypoints: LatLng[]): Promise<RouteResult> {
  const valid = waypoints.filter((w) => isValidLatLng(w.lat, w.lng));
  if (valid.length < 2) {
    return {
      coordinates: valid.map((p) => [p.lat, p.lng]),
      distanceKm: 0,
      etaMinutes: 0,
      source: 'haversine-fallback',
    };
  }

  // Strictly format validated finite numbers into fixed-host OSRM URL (zero user-controlled host/path)
  const coordPath = valid
    .map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`)
    .join(';');

  const url = `https://router.project-osrm.org/route/v1/driving/${coordPath}?overview=full&geometries=geojson`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ShaGRestaurantDelivery/1.0',
        Accept: 'application/json',
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return buildStraightFallback(valid);
    }

    const data = (await res.json()) as {
      code?: string;
      routes?: {
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: [number, number][] };
      }[];
    };

    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route?.geometry?.coordinates?.length) {
      return buildStraightFallback(valid);
    }

    const coords: [number, number][] = route.geometry.coordinates
      .filter((pair) => Array.isArray(pair) && pair.length === 2)
      .map(([lng, lat]) => [lat, lng]);

    const distanceKm = Math.round(((route.distance ?? 0) / 1000) * 100) / 100;
    const etaMinutes = Math.max(2, Math.round((route.duration ?? 0) / 60) + 2);

    return {
      coordinates: coords,
      distanceKm,
      etaMinutes,
      source: 'osrm',
    };
  } catch {
    clearTimeout(timeout);
    return buildStraightFallback(valid);
  }
}
