import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  evaluateRentPrice,
  normalizeTerritoryName,
  resolveNearestNeighborhood
} from '../../src/domain/rent.js';
import type { DatasetEnvelope, HutRecord, ObraRecord, TerraceRecord } from '../../src/domain/types.js';
import { DiskCacheStore } from '../../src/infrastructure/cache.js';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import {
  buildRentDatasetFromCsvs,
  fetchRentDataset
} from '../../src/infrastructure/sources/rentClient.js';

const TS = '2026-12-27T10:00:00.000Z';
const DATASET_URL = 'https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/b37xv8wcjh';

const SAMPLE_MONTHLY_CSV = [
  'Dim-00:TEMPS,Dim-01:TERRITORI,Dim-01:TERRITORI (order),Dim-01:TERRITORI (type),TIME_TYPE,VALUE',
  '2025-04-01T00:00:00Z,"Barcelona",-1,Municipi,Trimestre,1100.00',
  '2026-04-01T00:00:00Z,"Barcelona",-1,Municipi,Trimestre,1140.89',
  '2026-01-01T00:00:00Z,"Barcelona",-1,Municipi,Any,1135.00',
  '2026-04-01T00:00:00Z,"Catalunya",-1,Comunitat Autònoma,Trimestre,900.00',
  '2026-04-01T00:00:00Z,"Eixample",2,Districte,Trimestre,1340.50',
  '2025-04-01T00:00:00Z,"l\'Antiga Esquerra de l\'Eixample",8,Barri,Trimestre,1300.00',
  '2026-04-01T00:00:00Z,"l\'Antiga Esquerra de l\'Eixample",8,Barri,Trimestre,1365.40',
  '2026-04-01T00:00:00Z,"el Poble Sec - AEI Parc Montjuïc",11,Barri,Trimestre,1020.00',
  '2026-01-01T00:00:00Z,"Canyelles",49,Barri,Trimestre,857.38'
].join('\n');

const SAMPLE_PER_M2_CSV = [
  'Dim-00:TEMPS,Dim-01:TERRITORI,Dim-01:TERRITORI (order),Dim-01:TERRITORI (type),TIME_TYPE,VALUE',
  '2025-04-01T00:00:00Z,"Barcelona",-1,Municipi,Trimestre,16.56',
  '2026-04-01T00:00:00Z,"Barcelona",-1,Municipi,Trimestre,17.13',
  '2026-04-01T00:00:00Z,"Eixample",2,Districte,Trimestre,18.90',
  '2025-04-01T00:00:00Z,"l\'Antiga Esquerra de l\'Eixample",8,Barri,Trimestre,18.00',
  '2026-04-01T00:00:00Z,"l\'Antiga Esquerra de l\'Eixample",8,Barri,Trimestre,18.85',
  '2026-04-01T00:00:00Z,"el Poble Sec - AEI Parc Montjuïc",11,Barri,Trimestre,16.80',
  '2026-01-01T00:00:00Z,"Canyelles",49,Barri,Trimestre,13.10'
].join('\n');

const SAMPLE_CONTRACTS_CSV = [
  'Dim-00:TEMPS,Dim-01:TERRITORI,Dim-01:TERRITORI (order),Dim-01:TERRITORI (type),TIME_TYPE,VALUE',
  '2026-04-01T00:00:00Z,"Barcelona",-1,Municipi,Trimestre,7845',
  '2026-04-01T00:00:00Z,"Eixample",2,Districte,Trimestre,1210',
  '2026-04-01T00:00:00Z,"l\'Antiga Esquerra de l\'Eixample",8,Barri,Trimestre,312',
  '2026-04-01T00:00:00Z,"el Poble Sec - AEI Parc Montjuïc",11,Barri,Trimestre,180',
  '2026-01-01T00:00:00Z,"Canyelles",49,Barri,Trimestre,12'
].join('\n');

describe('domain/rent and rentClient', () => {
  it('normalizes Barcelona neighborhood names including AEI suffixes and accents', () => {
    expect(normalizeTerritoryName('el Poble Sec - AEI Parc Montjuïc')).toBe('el poble sec');
    expect(normalizeTerritoryName('la Marina del Prat Vermell - AEI Zona Franca')).toBe(
      'la marina del prat vermell'
    );
    expect(normalizeTerritoryName("l'Antiga Esquerra de l'Eixample")).toBe(
      'l antiga esquerra de l eixample'
    );
    expect(normalizeTerritoryName(null)).toBe('');
  });

  it('builds a quarterly dataset from the three Portal Barcelona Dades CSV exports', () => {
    const ds = buildRentDatasetFromCsvs(
      SAMPLE_MONTHLY_CSV,
      SAMPLE_PER_M2_CSV,
      SAMPLE_CONTRACTS_CSV
    );

    expect(ds.latestPeriodDate).toBe('2026-04-01');
    expect(ds.city?.monthlyEur).toBe(1140.89);
    expect(ds.city?.contractsCount).toBe(7845);
    expect(ds.city?.prevYearMonthlyEur).toBe(1100);
    expect(ds.districts).toHaveLength(1);
    expect(ds.neighborhoods).toHaveLength(3);

    const canyelles = ds.neighborhoods.find((n) => n.territory === 'Canyelles');
    expect(canyelles?.periodDate).toBe('2026-01-01');
    expect(canyelles?.quarter).toBe(1);
    expect(canyelles?.monthlyEur).toBe(857.38);
    expect(canyelles?.contractsCount).toBe(12);

    expect(() => buildRentDatasetFromCsvs('header\n', 'header\n', 'header\n')).toThrow(
      'Empty rent dataset'
    );
  });

  it('evaluates neighborhood match, district/city fallbacks and price bands accurately', () => {
    const ds = buildRentDatasetFromCsvs(
      SAMPLE_MONTHLY_CSV,
      SAMPLE_PER_M2_CSV,
      SAMPLE_CONTRACTS_CSV
    );
    const env: DatasetEnvelope<typeof ds> = { status: 'ok', fetchedAt: TS, data: ds };

    const eixampleBarri = evaluateRentPrice(
      env,
      { neighborhood: "l'Antiga Esquerra de l'Eixample", district: 'EIXAMPLE' },
      DATASET_URL
    );
    expect(eixampleBarri.scope).toBe('neighborhood');
    expect(eixampleBarri.priceBand).toBe('above_city');
    expect(eixampleBarri.yoyMonthlyPct).toBe(5);
    expect(eixampleBarri.vsCityPct).toBe(19.7);

    const pobleSec = evaluateRentPrice(
      env,
      { neighborhood: 'el Poble Sec', district: 'Sants-Montjuïc' },
      DATASET_URL
    );
    expect(pobleSec.scope).toBe('neighborhood');
    expect(pobleSec.priceBand).toBe('below_city');

    const districtFallback = evaluateRentPrice(
      env,
      { neighborhood: 'Barrio Inexistente', district: 'Eixample' },
      DATASET_URL
    );
    expect(districtFallback.scope).toBe('district');
    expect(districtFallback.territoryName).toBe('Eixample');

    const cityFallback = evaluateRentPrice(
      env,
      { neighborhood: null, district: 'Otro Distrito' },
      DATASET_URL
    );
    expect(cityFallback.scope).toBe('city');
    expect(cityFallback.vsCityPct).toBeNull();
    expect(cityFallback.priceBand).toBe('near_city');

    const unavailable = evaluateRentPrice(
      { status: 'unavailable', fetchedAt: null, data: null, error: 'offline' },
      { neighborhood: 'el Raval', district: 'Ciutat Vella' },
      DATASET_URL
    );
    expect(unavailable.scope).toBe('unavailable');
    expect(unavailable.priceBand).toBe('unavailable');
  });

  it('resolves the nearest neighborhood across HUTs, terraces and road works', () => {
    const point = { lat: 41.392, lng: 2.159 };
    const huts: HutRecord[] = [
      {
        expedient: '1',
        license: 'H1',
        address: 'A',
        neighborhood: 'Far Hut Barri',
        district: 'D1',
        places: 4,
        lat: 41.395,
        lng: 2.159
      }
    ];
    const terraces: TerraceRecord[] = [
      {
        address: 'T',
        neighborhood: 'Close Terrace Barri',
        district: 'D2',
        tables: 4,
        chairs: 16,
        validity: 'Anual',
        lat: 41.3921,
        lng: 2.159
      }
    ];
    const obras: ObraRecord[] = [
      {
        code: 'O1',
        title: 'O',
        description: '',
        type: 'U',
        location: 'L',
        neighborhood: 'Mid Obra Barri',
        district: 'D3',
        status: 'En execució',
        startDate: null,
        endDate: null,
        promoter: 'BIMSA',
        url: null,
        lat: 41.393,
        lng: 2.159
      }
    ];

    expect(resolveNearestNeighborhood(point, { huts, obras, terraces })).toEqual({
      neighborhood: 'Close Terrace Barri',
      district: 'D2'
    });
  });

  it('fetches credentials dynamically, sends X-IBM-Client-Id header, caches and degrades to stale', async () => {
    const cacheDir = path.join(os.tmpdir(), `radar-rent-test-${Date.now()}`);
    const cache = new DiskCacheStore(cacheDir);
    const logger = new ErrorLogger(path.join(cacheDir, 'logs'));
    const seenHeaders: Array<Record<string, string> | undefined> = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      seenHeaders.push(init?.headers as Record<string, string> | undefined);
      if (url.includes('apimanagerconsumercredentials.json')) {
        return new Response(JSON.stringify({ clientId: 'public-test-id' }), { status: 200 });
      }
      if (url.includes('id=b37xv8wcjh')) {
        return new Response(SAMPLE_MONTHLY_CSV, { status: 200 });
      }
      if (url.includes('id=5ibudgqbrb')) {
        return new Response(SAMPLE_PER_M2_CSV, { status: 200 });
      }
      if (url.includes('id=7i0g4usm60')) {
        return new Response(SAMPLE_CONTRACTS_CSV, { status: 200 });
      }
      return new Response('not found', { status: 404 });
    });

    const first = await fetchRentDataset({
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 3000,
      fetchImpl: mockFetch as unknown as typeof fetch
    });
    expect(first.status).toBe('ok');
    expect(first.data?.city?.monthlyEur).toBe(1140.89);
    expect(mockFetch).toHaveBeenCalledTimes(4);
    expect(
      seenHeaders.slice(1).every((h) => h?.['X-IBM-Client-Id'] === 'public-test-id')
    ).toBe(true);

    await cache.write('rent_incasol_v1', first.data, -1);
    const failingFetch = vi.fn(async () => new Response('down', { status: 500 }));
    const stale = await fetchRentDataset({
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 3000,
      fetchImpl: failingFetch as unknown as typeof fetch
    });
    expect(stale.status).toBe('stale');
    expect(stale.data?.city?.monthlyEur).toBe(1140.89);
  });
});
