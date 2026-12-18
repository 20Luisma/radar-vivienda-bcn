import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DiskCacheStore } from '../../src/infrastructure/cache.js';
import { loadConfig } from '../../src/infrastructure/config.js';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import { fetchAirQualityDataset, parseAirQualityCsvs } from '../../src/infrastructure/sources/airQualityClient.js';
import { fetchBicingDataset, mergeGbfsStations } from '../../src/infrastructure/sources/bicingClient.js';
import { searchBarcelonaAddresses } from '../../src/infrastructure/sources/geocoderClient.js';
import { fetchHutsDataset } from '../../src/infrastructure/sources/hutsClient.js';
import { LiveDataProvider } from '../../src/infrastructure/sources/liveProvider.js';
import { fetchNoiseTerracesDataset } from '../../src/infrastructure/sources/noiseTerracesClient.js';
import { fetchObrasDataset } from '../../src/infrastructure/sources/obrasClient.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'radar-bcn-test-'));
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

describe('infrastructure', () => {
  it('loads safe defaults from config and parses overrides', () => {
    const def = loadConfig({});
    expect(def.port).toBe(4180);
    expect(def.host).toBe('127.0.0.1');
    expect(def.offlineFixtures).toBe(false);

    const custom = loadConfig({ PORT: '4999', OFFLINE_FIXTURES: 'true', CACHE_TTL_REALTIME_SEC: '-5' });
    expect(custom.port).toBe(4999);
    expect(custom.offlineFixtures).toBe(true);
    expect(custom.cacheTtlRealtimeSec).toBe(300);
  });

  it('writes JSONL logs with redacted secrets and never throws on unwritable paths', async () => {
    const dir = await makeTempDir();
    const logger = new ErrorLogger(dir, '');
    logger.info('boot', { token: 'secret-123', port: 4180 });
    logger.warn('slow_source', { apiKey: 'abc' });
    logger.error('fail_test', new Error('boom'), { authorization: 'Bearer x' });

    await new Promise((r) => setTimeout(r, 40));
    const logContent = await readFile(path.join(dir, 'app.jsonl'), 'utf8');
    expect(logContent).toContain('[REDACTED]');
    expect(logContent).not.toContain('secret-123');
    expect(logContent).toContain('boom');

    const badLogger = new ErrorLogger('/dev/null/impossible-dir');
    expect(() => badLogger.error('safe', new Error('ignore'))).not.toThrow();
  });

  it('supports DiskCacheStore fresh hits, expired stale reads and resilient fallback', async () => {
    const dir = await makeTempDir();
    const cache = new DiskCacheStore(dir);
    const logger = new ErrorLogger(dir);

    await cache.write('huts_v1', [{ license: 'HUTB-1' }], 10, 1_000_000);
    const fresh = await cache.read('huts_v1', 1_005_000);
    expect(fresh?.fresh).toBe(true);

    const stale = await cache.read('huts_v1', 1_020_000);
    expect(stale?.fresh).toBe(false);

    await cache.write('huts_v1', [], 0, Date.now() - 10_000);
    const env = await fetchHutsDataset({
      cache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async () => {
        throw new Error('network down');
      }
    });
    expect(env.status).toBe('stale');
    expect(env.error).toContain('network down');
  });

  it('parses HUTs, Obras, AirQuality (zero-padded station IDs), Bicing fallback, Noise/Terraces and ICGC filter', async () => {
    const dir = await makeTempDir();
    const cache = new DiskCacheStore(dir);
    const logger = new ErrorLogger(dir);

    const hutsCsv =
      'N_EXPEDIENT,CODI_DISTRICTE,NOM_DISTRICTE,CODI_BARRI,NOM_BARRI,TIPUS_CARRER,CARRER,TIPUS_NUM,NUM1,LLETRA1,NUM2,LLETRA2,BLOC,PORTAL,ESCALA,PIS,PORTA,NUMERO_REGISTRE_GENERALITAT,NUMERO_PLACES,LONGITUD_X,LATITUD_Y\n' +
      '02-1,02,EIXAMPLE,08,l Antiga Esquerra,Carrer,BALMES,1,100,,,,,,,,2,HUTB-100,4,2.15916,41.39207\n' +
      'BAD,01,OUT,01,Out,Carrer,MADRID,1,1,,,,,,,,1,HUTB-BAD,2,-3.7,40.4\n';

    const hutsEnv = await fetchHutsDataset({
      cache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async () => new Response(hutsCsv, { status: 200 })
    });
    expect(hutsEnv.status).toBe('ok');
    expect(hutsEnv.data).toHaveLength(1);
    expect(hutsEnv.data?.[0]?.address).toBe('Carrer BALMES, 100');

    const obrasJson = [
      {
        codi: 'OB-1',
        ubicacio: 'C. Balmes 100',
        nom_districte: 'Eixample',
        nom_barri: ' Eixample ',
        tipusobra: 'Urbanització',
        data_inici: '2026-05-01 00:00:00',
        data_fi: '2027-01-10 00:00:00',
        promotor: 'BIMSA',
        estat: 'En execució',
        titol: 'Obra activa',
        descripcio: 'Detall',
        url_web_obres: 'https://bcn.cat',
        geometria_wgs84: 'POINT (2.15916 41.39207)'
      },
      {
        codi: 'OB-1',
        estat: 'En execució',
        titol: 'Obra activa',
        data_fi: '2027-06-30 00:00:00',
        geometria_wgs84: 'POINT (2.15916 41.39207)'
      },
      {
        codi: 'OB-2',
        estat: 'Finalitzada',
        geometria_wgs84: 'POINT (2.15916 41.39207)'
      }
    ];
    const obrasEnv = await fetchObrasDataset({
      cache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async () => new Response(JSON.stringify(obrasJson), { status: 200 })
    });
    expect(obrasEnv.data).toHaveLength(1);
    expect(obrasEnv.data?.[0]?.code).toBe('OB-1');
    expect(obrasEnv.data?.[0]?.endDate).toBe('2027-06-30');

    const stationsCsv =
      'Estacio,nom_cabina,Longitud,Latitud,ubicacio,Nom_districte,Nom_barri\n' +
      '43,Barcelona - Eixample,2.1538,41.3853,Av Roma,Eixample,Eixample\n';
    const detailCsv =
      'ESTACIO,CODI_CONTAMINANT,ANY,MES,DIA,H01,V01,H02,V02\n' +
      '043,8,2026,12,18,22.5,V,31.2,V\n' +
      '043,10,2026,12,18,19.1,V,,N\n';
    const parsedAir = parseAirQualityCsvs(stationsCsv, detailCsv);
    expect(parsedAir.stations[0]?.readings.no2?.value).toBe(31.2);
    expect(parsedAir.stations[0]?.readings.pm10?.value).toBe(19.1);

    const airEnv = await fetchAirQualityDataset({
      cache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async (url) => {
        const text = String(url).includes('7de4c08f') ? stationsCsv : detailCsv;
        return new Response(text, { status: 200 });
      }
    });
    expect(airEnv.status).toBe('ok');

    const cityBikesPayload = {
      network: {
        stations: [
          {
            id: 'cb-1',
            name: 'Balmes 108',
            latitude: 41.3925,
            longitude: 2.1586,
            free_bikes: 8,
            empty_slots: 12,
            extra: { normal_bikes: 5, ebikes: 3, slots: 20 }
          }
        ]
      }
    };
    const bicingEnv = await fetchBicingDataset({
      cache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async (url) => {
        if (String(url).includes('citybik.es')) {
          return new Response(JSON.stringify(cityBikesPayload), { status: 200 });
        }
        return new Response('down', { status: 503 });
      }
    });
    expect(bicingEnv.status).toBe('ok');
    expect(bicingEnv.data?.[0]?.ebikes).toBe(3);

    const terracesCsv =
      '"EMPLACAMENT";"NOM_BARRI";"NOM_DISTRICTE";"TAULES";"CADIRES";"VIGENCIA";"LATITUD";"LONGITUD"\n' +
      '"C. BALMES, 96";"Eixample";"Eixample";6.00;24.00;"Anual";"41.3919";"2.1594"\n';
    const noiseCsv =
      '"TRAM","TOTAL_D","TOTAL_E","TOTAL_N","TOTAL_DEN","OCI_N","GEOM_WKT"\n' +
      '"T1","65 - 70 dB(A)","60 - 65 dB(A)","55 - 60 dB(A)","65 - 70 dB(A)","< 40 dB(A)","MultiLineString ((429704.41 4582623.53, 429710.00 4582630.00))"\n';
    const ntEnv = await fetchNoiseTerracesDataset({
      cache,
      logger,
      ttlTerracesSec: 60,
      ttlNoiseSec: 60,
      timeoutMs: 1000,
      fetchImpl: async (url) => {
        const txt = String(url).includes('ca298802') ? terracesCsv : noiseCsv;
        return new Response(txt, { status: 200 });
      }
    });
    expect(ntEnv.status).toBe('ok');
    expect(ntEnv.data?.noiseSegments).toHaveLength(1);
    expect(ntEnv.data?.terraces).toHaveLength(1);

    const icgcPayload = {
      features: [
        {
          geometry: { coordinates: [2.15916, 41.39207] },
          properties: {
            etiqueta: 'Carrer de Balmes 100, Barcelona',
            nom: 'Carrer de Balmes',
            portal: '100',
            codi_postal: '08008',
            id_municipi: '080193',
            municipi: 'Barcelona'
          }
        },
        {
          geometry: { coordinates: [0.823, 41.673] },
          properties: {
            etiqueta: 'Carrer de Balmes 100, Bellvís',
            id_municipi: '250523',
            municipi: 'Bellvís'
          }
        }
      ]
    };
    const suggestions = await searchBarcelonaAddresses({
      query: 'Balmes 100',
      timeoutMs: 1000,
      logger,
      fetchImpl: async () => new Response(JSON.stringify(icgcPayload), { status: 200 })
    });
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]?.postalCode).toBe('08008');

    const cachedAgain = await fetchHutsDataset({
      cache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async () => {
        throw new Error('should not fetch');
      }
    });
    expect(cachedAgain.status).toBe('ok');

    const emptyCache = new DiskCacheStore(await makeTempDir());
    const unavail = await fetchHutsDataset({
      cache: emptyCache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async () => {
        throw new Error('offline');
      }
    });
    expect(unavail.status).toBe('unavailable');

    const mergedGbfs = mergeGbfsStations(
      [
        { station_id: '1', name: 'Balmes 100', lat: 41.392, lon: 2.159, capacity: 20 },
        { station_id: '2', name: 'Outside', lat: 40.4, lon: -3.7, capacity: 10 },
        { station_id: '3', name: 'MissingStatus', lat: 41.392, lon: 2.159, capacity: 10 }
      ],
      [
        {
          station_id: '1',
          num_bikes_available: 6,
          num_bikes_available_types: { mechanical: 4, ebike: 2 },
          num_docks_available: 14,
          status: 'IN_SERVICE',
          last_reported: 1700000000
        }
      ]
    );
    expect(mergedGbfs).toHaveLength(1);
    expect(mergedGbfs[0]?.ebikes).toBe(2);

    const liveCache = new DiskCacheStore(await makeTempDir());
    const liveProvider = new LiveDataProvider(
      loadConfig({}),
      liveCache,
      logger,
      async (url) => {
        const u = String(url);
        if (u.includes('b32fa7f6')) return new Response(hutsCsv, { status: 200 });
        if (u.includes('089bcf9e')) return new Response(JSON.stringify(obrasJson), { status: 200 });
        if (u.includes('7de4c08f')) return new Response(stationsCsv, { status: 200 });
        if (u.includes('c2032e7c')) return new Response(detailCsv, { status: 200 });
        if (u.includes('station_information')) {
          return new Response(
            JSON.stringify({ data: { stations: [{ station_id: '1', name: 'Balmes', lat: 41.392, lon: 2.159 }] } }),
            { status: 200 }
          );
        }
        if (u.includes('station_status')) {
          return new Response(
            JSON.stringify({
              data: {
                stations: [
                  {
                    station_id: '1',
                    num_bikes_available: 4,
                    num_bikes_available_types: { mechanical: 2, ebike: 2 },
                    num_docks_available: 10,
                    status: 'IN_SERVICE'
                  }
                ]
              }
            }),
            { status: 200 }
          );
        }
        if (u.includes('ca298802')) return new Response(terracesCsv, { status: 200 });
        if (u.includes('2017_tramer')) return new Response(noiseCsv, { status: 200 });
        if (u.includes('geocodificador')) return new Response(JSON.stringify(icgcPayload), { status: 200 });
        if (u.includes('Consulta_RCCOOR_Distancia')) {
          return new Response(
            JSON.stringify({
              Consulta_RCCOOR_DistanciaResult: {
                control: { cucoor: 1 },
                coordenadas_distancias: {
                  coordd: [{ lpcd: [{ pc: { pc1: '9828208', pc2: 'DF2892H' }, ldt: 'CL BALMES 98', dis: '0' }] }]
                }
              }
            }),
            { status: 200 }
          );
        }
        if (u.includes('Consulta_DNPRC')) {
          return new Response(
            JSON.stringify({
              consulta_dnprcResult: {
                control: { cudnp: 1 },
                lrcdnp: { rcdnp: [{ debi: { luso: 'Residencial', sfc: '120', ant: '1930' } }] }
              }
            }),
            { status: 200 }
          );
        }
        return new Response('not found', { status: 404 });
      }
    );
    expect((await liveProvider.getHuts()).status).toBe('ok');
    expect((await liveProvider.getObras()).status).toBe('ok');
    expect((await liveProvider.getAirQuality()).status).toBe('ok');
    expect((await liveProvider.getBicing()).status).toBe('ok');
    expect((await liveProvider.getNoiseTerraces()).status).toBe('ok');
    expect((await liveProvider.getCatastro({ lat: 41.39207, lng: 2.15916 })).status).toBe('ok');
    expect(await liveProvider.searchAddress('Balmes')).toHaveLength(1);
  });
});
