import { describe, expect, it } from 'vitest';
import { extractUtmWktCentroid, utm31nToWgs84 } from '../../src/domain/utm.js';

describe('domain/utm', () => {
  it('converts ETRS89 UTM 31N coordinates for Carrer de Balmes 100 into accurate WGS84', () => {
    const wgs = utm31nToWgs84(429704.41, 4582623.53);
    expect(wgs.lat).toBeCloseTo(41.39207, 4);
    expect(wgs.lng).toBeCloseTo(2.15916, 4);
  });

  it('extracts centroid from UTM MultiLineString WKT used by Open Data BCN noise maps', () => {
    const wkt =
      'MultiLineString ((430229.78859372 4586585.19905775, 430181.87658409 4586593.70443592))';
    const wgs = extractUtmWktCentroid(wkt);
    expect(wgs).not.toBeNull();
    expect(wgs!.lat).toBeGreaterThan(41.42);
    expect(wgs!.lat).toBeLessThan(41.44);
    expect(wgs!.lng).toBeGreaterThan(2.16);
    expect(wgs!.lng).toBeLessThan(2.17);
  });

  it('returns null on empty or non-numeric UTM WKT strings', () => {
    expect(extractUtmWktCentroid(null)).toBeNull();
    expect(extractUtmWktCentroid('')).toBeNull();
    expect(extractUtmWktCentroid('MultiLineString EMPTY')).toBeNull();
  });
});
