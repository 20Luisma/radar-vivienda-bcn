import type { Coordinates } from './types.js';

export const BARCELONA_BBOX = {
  minLat: 41.315,
  maxLat: 41.475,
  minLng: 2.05,
  maxLng: 2.235
} as const;

const EARTH_RADIUS_M = 6_371_000;
const DEG_TO_RAD = Math.PI / 180;
const WKT_PAIR_RE = /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g;

/** Checks whether coordinates are finite numbers inside Barcelona's bounding box. */
export function isInsideBarcelona(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return false;
  }
  return (
    lat >= BARCELONA_BBOX.minLat &&
    lat <= BARCELONA_BBOX.maxLat &&
    lng >= BARCELONA_BBOX.minLng &&
    lng <= BARCELONA_BBOX.maxLng
  );
}

/** Computes great-circle distance in meters between two WGS84 points. */
export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

/** Extracts the arithmetic centroid of coordinate pairs in a WGS84 WKT geometry. */
export function extractWktCentroid(wkt: string | null | undefined): Coordinates | null {
  if (!wkt) {
    return null;
  }
  let sumLng = 0;
  let sumLat = 0;
  let count = 0;

  for (const match of wkt.matchAll(WKT_PAIR_RE)) {
    const lng = Number(match[1]);
    const lat = Number(match[2]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) {
      sumLng += lng;
      sumLat += lat;
      count += 1;
    }
  }

  if (count === 0) {
    return null;
  }
  return { lat: sumLat / count, lng: sumLng / count };
}
