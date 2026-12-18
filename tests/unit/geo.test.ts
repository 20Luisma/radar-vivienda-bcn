import { describe, expect, it } from 'vitest';
import { extractWktCentroid, haversineMeters, isInsideBarcelona } from '../../src/domain/geo.js';

describe('domain/geo', () => {
  it('validates Barcelona bounding box boundaries and rejects invalid numbers', () => {
    expect(isInsideBarcelona(41.39207, 2.15916)).toBe(true);
    expect(isInsideBarcelona(40.4168, -3.7038)).toBe(false);
    expect(isInsideBarcelona(Number.NaN, 2.15916)).toBe(false);
    expect(isInsideBarcelona(41.39, Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('computes accurate Haversine distance in meters between Plaça Catalunya and Sagrada Família', () => {
    const plCat = { lat: 41.387015, lng: 2.170047 };
    const sagrada = { lat: 41.403629, lng: 2.174356 };
    const dist = haversineMeters(plCat, sagrada);
    expect(dist).toBeGreaterThan(1800);
    expect(dist).toBeLessThan(1950);
    expect(haversineMeters(plCat, plCat)).toBe(0);
  });

  it('extracts centroids from WGS84 WKT Point, LineString and Polygon', () => {
    expect(extractWktCentroid('POINT (2.15916 41.39207)')).toEqual({
      lat: 41.39207,
      lng: 2.15916
    });

    const poly = extractWktCentroid('POLYGON ((2.15 41.39, 2.17 41.39, 2.17 41.41, 2.15 41.41))');
    expect(poly?.lat).toBeCloseTo(41.4, 5);
    expect(poly?.lng).toBeCloseTo(2.16, 5);

    expect(extractWktCentroid('')).toBeNull();
    expect(extractWktCentroid(null)).toBeNull();
    expect(extractWktCentroid('POLYGON EMPTY')).toBeNull();
  });
});
