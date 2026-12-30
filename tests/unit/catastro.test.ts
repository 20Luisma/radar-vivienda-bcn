import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { evaluateCatastro } from '../../src/domain/catastro.js';
import type { CatastroBuilding, DatasetEnvelope } from '../../src/domain/types.js';
import { DiskCacheStore } from '../../src/infrastructure/cache.js';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import {
  fetchCatastroBuilding,
  parseCatastroBuildingDetail,
  parseCatastroNearestParcel
} from '../../src/infrastructure/sources/catastroClient.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'radar-catastro-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('catastro domain and client', () => {
  it('evaluates building age bands, ITE threshold and HUT share clamp', () => {
    const base: CatastroBuilding = {
      cadastralRef: '9718827DF2891H',
      address: 'CL DIPUTACIO 160 BARCELONA',
      distanceMeters: 0,
      yearBuilt: 1900,
      builtAreaM2: 2100,
      avgResidentialAreaM2: 140,
      primaryUse: 'Residencial',
      totalUnits: 12,
      residentialUnits: 10,
      commercialUnits: 2,
      sedeUrl: 'https://www1.sedecatastro.gob.es/'
    };
    const env: DatasetEnvelope<CatastroBuilding> = {
      status: 'ok',
      fetchedAt: '2026-12-18T18:00:00.000Z',
      data: base
    };

    const oldBuilding = evaluateCatastro(env, 3, 'ok', 2026);
    expect(oldBuilding.buildingAgeYears).toBe(126);
    expect(oldBuilding.iteRequired).toBe(true);
    expect(oldBuilding.ageBand).toBe('ite_required');
    expect(oldBuilding.hutsSharePct).toBe(30);

    const midBuilding = evaluateCatastro({ ...env, data: { ...base, yearBuilt: 1998 } }, 15, 'ok', 2026);
    expect(midBuilding.ageBand).toBe('mid');
    expect(midBuilding.iteRequired).toBe(false);
    expect(midBuilding.hutsSharePct).toBe(100);

    const newBuilding = evaluateCatastro(
      { ...env, data: { ...base, yearBuilt: 2018 } },
      2,
      'unavailable',
      2026
    );
    expect(newBuilding.ageBand).toBe('new');
    expect(newBuilding.hutsSharePct).toBeNull();

    const empty = evaluateCatastro({ status: 'unavailable', fetchedAt: null, data: null }, 2, 'ok', 2026);
    expect(empty.ageBand).toBe('unavailable');
    expect(empty.cadastralRef).toBeNull();
  });

  it('parses RCCOOR_Distancia (array, single object, out-of-range, error)', () => {
    const arrayPayload = {
      Consulta_RCCOOR_DistanciaResult: {
        control: { cucoor: 1, cuerr: 0 },
        coordenadas_distancias: {
          coordd: [
            {
              lpcd: [
                { pc: { pc1: '9718827', pc2: 'DF2891H' }, ldt: 'CL DIPUTACIO 160', dis: '12.4' },
                { pc: { pc1: '9718828', pc2: 'DF2891H' }, ldt: 'CL DIPUTACIO 162', dis: '2.1' }
              ]
            }
          ]
        }
      }
    };
    const nearest = parseCatastroNearestParcel(arrayPayload);
    expect(nearest?.cadastralRef).toBe('9718828DF2891H');
    expect(nearest?.distanceMeters).toBe(2);

    const singleObjPayload = {
      Consulta_RCCOOR_DistanciaResult: {
        control: { cucoor: 1 },
        coordenadas_distancias: {
          coordd: {
            lpcd: { pc: { pc1: '9828208', pc2: 'DF2892H' }, ldt: 'CL BALMES 98', dis: '0' }
          }
        }
      }
    };
    expect(parseCatastroNearestParcel(singleObjPayload)?.cadastralRef).toBe('9828208DF2892H');

    const farPayload = {
      Consulta_RCCOOR_DistanciaResult: {
        control: { cucoor: 1 },
        coordenadas_distancias: {
          coordd: [{ lpcd: [{ pc: { pc1: '1111111', pc2: 'AAAAAAA' }, ldt: 'FAR', dis: '80' }] }]
        }
      }
    };
    expect(parseCatastroNearestParcel(farPayload)).toBeNull();

    const errorPayload = {
      Consulta_RCCOOR_DistanciaResult: { control: { cuerr: 1 } }
    };
    expect(parseCatastroNearestParcel(errorPayload)).toBeNull();
  });

  it('parses DNPRC horizontal division and single-parcel responses', () => {
    const parcel = {
      pc1: '9718827',
      pc2: 'DF2891H',
      cadastralRef: '9718827DF2891H',
      address: 'CL DIPUTACIO 160 BARCELONA',
      distanceMeters: 0
    };

    const multiUnitPayload = {
      consulta_dnprcResult: {
        control: { cudnp: 3 },
        lrcdnp: {
          rcdnp: [
            { debi: { luso: 'Comercial', sfc: '400', ant: '1900' } },
            { debi: { luso: 'Residencial', sfc: '120', ant: '1900' } },
            { debi: { luso: 'Residencial', sfc: '80', ant: '1910' } }
          ]
        }
      }
    };
    const multi = parseCatastroBuildingDetail(multiUnitPayload, parcel);
    expect(multi?.totalUnits).toBe(3);
    expect(multi?.residentialUnits).toBe(2);
    expect(multi?.commercialUnits).toBe(1);
    expect(multi?.builtAreaM2).toBe(600);
    expect(multi?.avgResidentialAreaM2).toBe(100);
    expect(multi?.yearBuilt).toBe(1900);
    expect(multi?.primaryUse).toBe('Residencial');

    const singleParcelPayload = {
      consulta_dnprcResult: {
        control: { cudnp: 1 },
        bico: {
          bi: { debi: { luso: 'Sanidad y Beneficencia', sfc: '2530', ant: '1968' } },
          lcons: [
            { lcd: 'COMERCIO', dfcons: { stl: '174' } },
            { lcd: 'VIVIENDA', dfcons: { stl: '120' } }
          ]
        }
      }
    };
    const single = parseCatastroBuildingDetail(singleParcelPayload, parcel);
    expect(single?.totalUnits).toBe(1);
    expect(single?.residentialUnits).toBe(1);
    expect(single?.commercialUnits).toBe(1);
    expect(single?.yearBuilt).toBe(1968);
    expect(single?.builtAreaM2).toBe(2530);

    expect(parseCatastroBuildingDetail({ consulta_dnprcResult: { control: { cuerr: 1 } } }, parcel)).toBeNull();
  });

  it('fetches, caches for 30 days, handles empty parcel and falls back to stale/unavailable', async () => {
    const dir = await makeTempDir();
    const cache = new DiskCacheStore(dir);
    const logger = new ErrorLogger(dir);
    const point = { lat: 41.38348, lng: 2.15813 };

    const coordResp = {
      Consulta_RCCOOR_DistanciaResult: {
        control: { cucoor: 1 },
        coordenadas_distancias: {
          coordd: [{ lpcd: [{ pc: { pc1: '9718827', pc2: 'DF2891H' }, ldt: 'CL DIPUTACIO 160', dis: '0' }] }]
        }
      }
    };
    const dnprcResp = {
      consulta_dnprcResult: {
        control: { cudnp: 1 },
        lrcdnp: { rcdnp: [{ debi: { luso: 'Residencial', sfc: '110', ant: '1925' } }] }
      }
    };

    const okRes = await fetchCatastroBuilding({
      point,
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      fetchImpl: async (url) => {
        const body = String(url).includes('Consulta_DNPRC') ? dnprcResp : coordResp;
        return new Response(JSON.stringify(body), { status: 200 });
      }
    });
    expect(okRes.status).toBe('ok');
    expect(okRes.data?.cadastralRef).toBe('9718827DF2891H');

    // Fresh cache hit should not invoke network
    const hitRes = await fetchCatastroBuilding({
      point,
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      fetchImpl: async () => {
        throw new Error('should not call network');
      }
    });
    expect(hitRes.status).toBe('ok');
    expect(hitRes.data?.yearBuilt).toBe(1925);

    // No parcel within 35 m
    const emptyPoint = { lat: 41.385, lng: 2.16 };
    const noParcel = await fetchCatastroBuilding({
      point: emptyPoint,
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            Consulta_RCCOOR_DistanciaResult: { control: { cucoor: 0 }, coordenadas_distancias: { coordd: [] } }
          }),
          { status: 200 }
        )
    });
    expect(noParcel.status).toBe('ok');
    expect(noParcel.data).toBeNull();

    // Stale fallback when cache expired and fetch throws
    const staleKey = `catastro_v1_${Math.round(41.39 * 10000)}_${Math.round(2.15 * 10000)}`;
    await cache.write(staleKey, okRes.data, 0, Date.now() - 10_000);
    const staleRes = await fetchCatastroBuilding({
      point: { lat: 41.39, lng: 2.15 },
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      fetchImpl: async () => {
        throw new Error('catastro timeout');
      }
    });
    expect(staleRes.status).toBe('stale');
    expect(staleRes.error).toContain('catastro timeout');

    // Unavailable when uncached and fetch throws
    const unavailRes = await fetchCatastroBuilding({
      point: { lat: 41.4, lng: 2.19 },
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      fetchImpl: async () => {
        throw new Error('offline');
      }
    });
    expect(unavailRes.status).toBe('unavailable');
    expect(unavailRes.data).toBeNull();
  });

  it('decouples slow DNPRC to background, returns parcel metadata without caching partial, and caches full building', async () => {
    const dir = await makeTempDir();
    const cache = new DiskCacheStore(dir);
    const logger = new ErrorLogger(dir);
    const point = { lat: 41.3929, lng: 2.1513 };

    const coordResp = {
      Consulta_RCCOOR_DistanciaResult: {
        control: { cuerr: 0 },
        coordenadas_distancias: {
          coordd: {
            lpcd: [
              {
                pc: { pc1: '9129617', pc2: 'DF2892G' },
                ldt: 'CL MUNTANER 196 BARCELONA (BARCELONA)',
                dis: '0'
              }
            ]
          }
        }
      }
    };
    const dnprcResp = {
      consulta_dnprcResult: {
        control: { cuerr: 0 },
        lrcdnp: {
          rcdnp: Array.from({ length: 245 }, () => ({
            debi: { luso: 'Residencial', sfc: '90', ant: '1981' }
          }))
        }
      }
    };

    let dnprcCalls = 0;
    const firstStart = Date.now();
    const first = await fetchCatastroBuilding({
      point,
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      dnprcWaitMs: 30,
      dnprcBackgroundTimeoutMs: 2000,
      fetchImpl: async (url) => {
        if (String(url).includes('Consulta_DNPRC')) {
          dnprcCalls += 1;
          await new Promise((resolve) => setTimeout(resolve, 180));
          return new Response(JSON.stringify(dnprcResp), { status: 200 });
        }
        return new Response(JSON.stringify(coordResp), { status: 200 });
      }
    });
    const firstElapsed = Date.now() - firstStart;

    expect(firstElapsed).toBeLessThan(150);
    expect(first.status).toBe('stale');
    expect(first.data?.cadastralRef).toBe('9129617DF2892G');
    expect(first.data?.sedeUrl).toContain('9129617');
    expect(first.data?.yearBuilt).toBeNull();
    expect(first.error).toContain('segundo plano');

    // Wait for background DNPRC completion
    await new Promise((resolve) => setTimeout(resolve, 240));

    // Second call must hit full disk cache without calling network
    const second = await fetchCatastroBuilding({
      point,
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      fetchImpl: async () => {
        throw new Error('should serve full building from cache');
      }
    });
    expect(second.status).toBe('ok');
    expect(second.data?.yearBuilt).toBe(1981);
    expect(second.data?.totalUnits).toBe(245);
    expect(dnprcCalls).toBe(1);
  });

  it('preserves RCCOOR parcel metadata without caching partial when DNPRC fails', async () => {
    const dir = await makeTempDir();
    const cache = new DiskCacheStore(dir);
    const logger = new ErrorLogger(dir);
    const point = { lat: 41.4123, lng: 2.1745 };

    const coordResp = {
      Consulta_RCCOOR_DistanciaResult: {
        control: { cuerr: 0 },
        coordenadas_distancias: {
          coordd: {
            lpcd: [
              {
                pc: { pc1: '1040501', pc2: 'DF3814A' },
                ldt: 'CL MARINA 253 BARCELONA (BARCELONA)',
                dis: '0'
              }
            ]
          }
        }
      }
    };

    const res = await fetchCatastroBuilding({
      point,
      cache,
      logger,
      ttlSec: 3600,
      timeoutMs: 2000,
      dnprcWaitMs: 500,
      dnprcBackgroundTimeoutMs: 500,
      fetchImpl: async (url) => {
        if (String(url).includes('Consulta_DNPRC')) {
          throw new Error('dnprc upstream failure');
        }
        return new Response(JSON.stringify(coordResp), { status: 200 });
      }
    });

    expect(res.status).toBe('stale');
    expect(res.data?.cadastralRef).toBe('1040501DF3814A');
    expect(res.data?.address).toContain('CL MARINA 253');
    expect(res.error).toContain('dnprc upstream failure');

    const key = `catastro_v1_${Math.round(point.lat * 10000)}_${Math.round(point.lng * 10000)}`;
    expect(await cache.read(key)).toBeNull();
  });
});
