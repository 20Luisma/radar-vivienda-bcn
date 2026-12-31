import { describe, expect, it } from 'vitest';
import { addressesMatchBuilding, parseStreetAddress } from '../../src/domain/addressMatch.js';
import { computeRadiografia } from '../../src/domain/radiografia.js';
import { evaluateHuts } from '../../src/domain/radiografiaLayers.js';
import type { DatasetEnvelope, HutRecord } from '../../src/domain/types.js';
import { SOURCE_META } from '../../src/infrastructure/sources/catalog.js';

const TS = '2026-12-26T10:00:00.000Z';
const ok = <T>(data: T): DatasetEnvelope<T> => ({ status: 'ok', fetchedAt: TS, data });
const offsetLat = (lat: number, meters: number) => lat + meters / 111195;

describe('domain/addressMatch', () => {
  it('normalizes Catastro and Open Data BCN Barcelona street addresses', () => {
    expect(parseStreetAddress('CL DIPUTACIO 160 BARCELONA (BARCELONA)')).toEqual({
      streetKey: 'DIPUTACIO',
      minNum: 160,
      maxNum: 160
    });
    expect(parseStreetAddress('Carrer de la Diputació, 160')).toEqual({
      streetKey: 'DIPUTACIO',
      minNum: 160,
      maxNum: 160
    });
    expect(addressesMatchBuilding('CL DIPUTACIO 160 BARCELONA (BARCELONA)', 'Carrer de la Diputació, 160')).toBe(true);
    expect(addressesMatchBuilding('RB POBLENOU 68 BARCELONA (BARCELONA)', 'Rambla del Poblenou, 68')).toBe(true);
    expect(addressesMatchBuilding('PZ OLLES 9 BARCELONA (BARCELONA)', 'Plaça OLLES, 9B')).toBe(true);
    expect(addressesMatchBuilding('CL BALMES 98-100, BARCELONA', 'Carrer de Balmes, 100')).toBe(true);
    expect(addressesMatchBuilding('CL BALMES 98-100, BARCELONA', 'Carrer de Balmes, 99')).toBe(false);
    expect(addressesMatchBuilding('CL BALMES 100, BARCELONA', 'Carrer de Balmes, 102')).toBe(false);
    expect(parseStreetAddress('')).toBeNull();
    expect(parseStreetAddress('BARCELONA')).toBeNull();
    expect(addressesMatchBuilding(null, 'Carrer de Balmes, 100')).toBe(false);
  });

  it('prevents double-counting a HUT across adjacent buildings within 18m (A/B/C regression)', () => {
    const licensePoint = { lat: 41.39207, lng: 2.15916 };
    const buildingA = { lat: offsetLat(licensePoint.lat, 15), lng: licensePoint.lng };
    const buildingB = { lat: offsetLat(licensePoint.lat, -15), lng: licensePoint.lng };
    const buildingC = { lat: offsetLat(licensePoint.lat, 20), lng: licensePoint.lng };

    const huts: HutRecord[] = [
      {
        expedient: 'EXP-A',
        license: 'HUTB-999001',
        address: 'Carrer de Balmes, 100',
        neighborhood: "l'Antiga Esquerra de l'Eixample",
        district: 'EIXAMPLE',
        places: 4,
        lat: licensePoint.lat,
        lng: licensePoint.lng
      }
    ];

    const evalA = evaluateHuts(buildingA, ok(huts), 'CL BALMES 100 BARCELONA (BARCELONA)');
    const evalB = evaluateHuts(buildingB, ok(huts), 'CL BALMES 102 BARCELONA (BARCELONA)');
    const evalC = evaluateHuts(buildingC, ok(huts), 'CL BALMES 104 BARCELONA (BARCELONA)');

    expect(evalA.buildingMatchMode).toBe('address');
    expect(evalA.inBuildingCount).toBe(1);
    expect(evalB.buildingMatchMode).toBe('address');
    expect(evalB.inBuildingCount).toBe(0);
    expect(evalB.inRadius100mCount).toBe(1);
    expect(evalC.inBuildingCount).toBe(0);

    const radB = computeRadiografia({
      point: buildingB,
      generatedAt: TS,
      huts: ok(huts),
      obras: ok([]),
      airQuality: ok({ stations: [] }),
      bicing: ok([]),
      noiseTerraces: ok({ noiseSegments: [], terraces: [] }),
      catastro: ok({
        cadastralRef: '9828208DF2892Z',
        address: 'CL BALMES 102 BARCELONA (BARCELONA)',
        distanceMeters: 0,
        yearBuilt: 1960,
        builtAreaM2: 1200,
        avgResidentialAreaM2: 90,
        primaryUse: 'Residencial',
        totalUnits: 10,
        residentialUnits: 10,
        commercialUnits: 0,
        sedeUrl: 'https://www1.sedecatastro.gob.es/'
      }),
      energy: ok([]),
      rent: { status: 'unavailable', fetchedAt: null, data: null },
      services: ok({ transports: [], healthCenters: [], parks: [] }),
      sourceMeta: SOURCE_META
    });

    expect(radB.huts.inBuildingCount).toBe(0);
    expect(radB.huts.buildingMatchMode).toBe('address');
    expect(radB.catastro.hutsSharePct).toBe(0);
  });

  it('falls back to 18m radius when Catastro address is unavailable and respects 60m safety cap', () => {
    const licensePoint = { lat: 41.39207, lng: 2.15916 };
    const nearby = { lat: offsetLat(licensePoint.lat, 15), lng: licensePoint.lng };
    const farSameAddress = { lat: offsetLat(licensePoint.lat, 80), lng: licensePoint.lng };

    const huts: HutRecord[] = [
      {
        expedient: 'EXP-1',
        license: 'HUTB-1',
        address: 'Carrer de Balmes, 100',
        neighborhood: 'Eixample',
        district: 'EIXAMPLE',
        places: 4,
        lat: licensePoint.lat,
        lng: licensePoint.lng
      }
    ];

    const fallback = evaluateHuts(nearby, ok(huts), null);
    expect(fallback.buildingMatchMode).toBe('radius_18m');
    expect(fallback.inBuildingCount).toBe(1);

    const farRes = evaluateHuts(farSameAddress, ok(huts), 'CL BALMES 100 BARCELONA (BARCELONA)');
    expect(farRes.buildingMatchMode).toBe('address');
    expect(farRes.inBuildingCount).toBe(0);
  });

  it('rejects overlapping even and odd ranges in both directions', () => {
    const firstRange = 'CL BALMES 90-94';
    const oppositeSide = 'Carrer de Balmes, 91-95';
    expect(addressesMatchBuilding(firstRange, oppositeSide)).toBe(false);
    expect(addressesMatchBuilding(oppositeSide, firstRange)).toBe(false);
    expect(addressesMatchBuilding('CL BALMES 94-90', 'Carrer de Balmes, 95-91')).toBe(false);
  });

  it('keeps overlapping ranges with a shared portal', () => {
    expect(addressesMatchBuilding('CL BALMES 92-96', 'Carrer de Balmes, 96-98')).toBe(true);
    expect(addressesMatchBuilding('CL BALMES 99-103', 'Carrer de Balmes, 101-105')).toBe(true);
  });
});
