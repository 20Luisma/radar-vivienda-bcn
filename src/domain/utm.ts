import type { Coordinates } from './types.js';

const WGS84_A = 6_378_137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;
const UTM_FALSE_EASTING = 500_000;
const ZONE_31_CENTRAL_MERIDIAN_RAD = (3 * Math.PI) / 180;
const RAD_TO_DEG = 180 / Math.PI;
const UTM_PAIR_RE = /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g;

/** Converts ETRS89 / WGS84 UTM Zone 31N coordinates (meters) to WGS84 lat/lng. */
export function utm31nToWgs84(easting: number, northing: number): Coordinates {
  const x = easting - UTM_FALSE_EASTING;
  const y = northing;

  const m = y / UTM_K0;
  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const mu =
    m /
    (WGS84_A *
      (1 - WGS84_E2 / 4 - (3 * WGS84_E2 * WGS84_E2) / 64 - (5 * Math.pow(WGS84_E2, 3)) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
    ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const c1 = WGS84_EP2 * cosPhi1 * cosPhi1;
  const t1 = tanPhi1 * tanPhi1;
  const n1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi1 * sinPhi1);
  const r1 = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinPhi1 * sinPhi1, 1.5);
  const d = x / (n1 * UTM_K0);

  const latRad =
    phi1 -
    ((n1 * tanPhi1) / r1) *
      ((d * d) / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * WGS84_EP2) * Math.pow(d, 4)) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * WGS84_EP2 - 3 * c1 * c1) *
          Math.pow(d, 6)) /
          720);

  const lngRad =
    ZONE_31_CENTRAL_MERIDIAN_RAD +
    (d -
      ((1 + 2 * t1 + c1) * Math.pow(d, 3)) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * WGS84_EP2 + 24 * t1 * t1) * Math.pow(d, 5)) /
        120) /
      cosPhi1;

  return {
    lat: latRad * RAD_TO_DEG,
    lng: lngRad * RAD_TO_DEG
  };
}

/** Extracts the centroid of a UTM Zone 31N WKT string and converts it to WGS84. */
export function extractUtmWktCentroid(wkt: string | null | undefined): Coordinates | null {
  if (!wkt) {
    return null;
  }
  let sumEasting = 0;
  let sumNorthing = 0;
  let count = 0;

  for (const match of wkt.matchAll(UTM_PAIR_RE)) {
    const easting = Number(match[1]);
    const northing = Number(match[2]);
    if (Number.isFinite(easting) && Number.isFinite(northing)) {
      sumEasting += easting;
      sumNorthing += northing;
      count += 1;
    }
  }

  if (count === 0) {
    return null;
  }
  return utm31nToWgs84(sumEasting / count, sumNorthing / count);
}
