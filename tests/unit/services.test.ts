import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  estimateWalkMinutes,
  evaluateEssentialServices,
  normalizeTransportStationKey
} from '../../src/domain/services.js';
import type { EssentialServicesDataset } from '../../src/domain/types.js';
import { DiskCacheStore } from '../../src/infrastructure/cache.js';
import { decodeTextBuffer } from '../../src/infrastructure/httpFetch.js';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import {
  fetchEssentialServicesDataset,
  parseHealthCentersCsv,
  parseParksCsv,
  parseTransportsCsv
} from '../../src/infrastructure/sources/servicesClient.js';

const POINT = { lat: 41.39207, lng: 2.15916 };
const TS = '2026-12-22T18:00:00.000Z';
const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'radar-services-test-'));
  tempDirs.push(dir);
  return dir;
}

function encodeUtf16LeWithBom(text: string): Uint8Array {
  const body = Buffer.from(text, 'utf16le');
  const out = new Uint8Array(2 + body.length);
  out[0] = 0xff;
  out[1] = 0xfe;
  out.set(body, 2);
  return out;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('domain/services and servicesClient', () => {
  it('decodes UTF-16LE, UTF-16BE and UTF-8 BOM buffers accurately', () => {
    const sample = 'name,label\nCAP,Atenció Primària';
    expect(decodeTextBuffer(encodeUtf16LeWithBom(sample))).toBe(sample);

    const beBody = Buffer.from(sample, 'utf16le').swap16();
    const beBytes = new Uint8Array(2 + beBody.length);
    beBytes[0] = 0xfe;
    beBytes[1] = 0xff;
    beBytes.set(beBody, 2);
    expect(decodeTextBuffer(beBytes)).toBe(sample);

    const utf8Bom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(sample, 'utf8')]);
    expect(decodeTextBuffer(utf8Bom)).toBe(sample);
  });

  it('parses Open Data BCN transports, health centers and parks CSVs', () => {
    const transportsCsv =
      '"CODI_CAPA","CAPA_GENERICA","NOM_CAPA","LONGITUD","LATITUD","EQUIPAMENT"\n' +
      '"K001","Transports","Metro","2.1597","41.3936","Metro (L3, L5) - DIAGONAL-"\n' +
      '"K002","Transports","FGC","2.1582","41.3931","FGC - PROVENÇA<center> (C. de Provença)-"\n' +
      '"K003","Transports","RENFE","2.1649","41.3921","RENFE - PASSEIG DE GRÀCIA-"\n' +
      '"K011","Transports","Tramvia","2.1890","41.4040","Tram - GLÒRIES-"\n' +
      '"K008","Transports","Estació marítima","2.1770","41.3710","Port"\n' +
      '"K001","Transports","Metro","-3.7000","40.4100","Madrid"\n';

    const stops = parseTransportsCsv(transportsCsv);
    expect(stops).toHaveLength(4);
    expect(stops[0]?.name).toBe('Metro (L3, L5) - DIAGONAL');
    expect(stops[1]?.name).toBe('FGC - PROVENÇA');
    expect(stops.map((s) => s.mode)).toEqual(['metro', 'fgc', 'rodalies', 'tram']);

    const healthCsv =
      'register_id,name,institution_name,addresses_road_name,addresses_start_street_number,secondary_filters_name,geo_epgs_4326_lat,geo_epgs_4326_lon\n' +
      '\uFEFF101,CAP Manso,,C. de Manso,19,CAPs,41.3779,2.1628\n' +
      '\uFEFF101,CAP Manso,,C. de Manso,19,CAPs,41.3779,2.1628\n' +
      '\uFEFF102,CUAP Ciutat Vella - Peracamps,,Av. de les Drassanes,13,Centres urgències (CUAPs),41.3765,2.1722\n' +
      '\uFEFF103,Medicina Estètica Balmes,,C. Mallorca,9999,Hospitals i clíniques,41.3920,2.1590\n' +
      '\uFEFF104,Fora de BCN,,Av. Test,1,CAPs,40.4100,-3.7000\n';

    const health = parseHealthCentersCsv(healthCsv);
    expect(health).toHaveLength(2);
    expect(health[0]?.kind).toBe('cap');
    expect(health[0]?.address).toBe('C. de Manso, 19');
    expect(health[1]?.kind).toBe('cuap');
    expect(health[1]?.name).toBe('CUAP Ciutat Vella - Peracamps');

    const parksCsv =
      'register_id,name,addresses_road_name,addresses_start_street_number,geo_epgs_4326_lat,geo_epgs_4326_lon\n' +
      '\uFEFF201,Jardins de Miramar,Plaça de l Armada,9999,41.3704,2.1721\n' +
      '\uFEFF201,Jardins de Miramar,Plaça de l Armada,9999,41.3704,2.1721\n' +
      '\uFEFF202,Jardins de Montserrat,C. de Rosselló,152,41.3901,2.1558\n';

    const parks = parseParksCsv(parksCsv);
    expect(parks).toHaveLength(2);
    expect(parks[0]?.address).toBe('Plaça de l Armada');
    expect(parks[1]?.address).toBe('C. de Rosselló, 152');
  });

  it('deduplicates transport entrances and classifies access levels accurately', () => {
    expect(estimateWalkMinutes(0)).toBe(1);
    expect(estimateWalkMinutes(240)).toBe(3);
    expect(normalizeTransportStationKey('Fontana')).toBe('fontana');
    expect(normalizeTransportStationKey('METRO (L3) - Fontana')).toBe('fontana');
    expect(normalizeTransportStationKey('FGC - PROVENÇA (C. de Provença)')).toBe('provenca');

    const dataset: EssentialServicesDataset = {
      transports: [
        { id: '1', name: 'Metro (L3, L5) - Diagonal', mode: 'metro', lat: 41.3936, lng: 2.1597 },
        { id: '2', name: 'diagonal', mode: 'metro', lat: 41.3934, lng: 2.1595 },
        { id: '3', name: 'FGC - Provença (C. de Provença)', mode: 'fgc', lat: 41.3931, lng: 2.1582 },
        { id: '4', name: 'FGC - Provença (C. del Rossellò)', mode: 'fgc', lat: 41.394, lng: 2.1589 }
      ],
      healthCenters: [
        { id: 'h1', name: 'CAP Manso', kind: 'cap', address: 'Manso 19', lat: 41.3892, lng: 2.1526 },
        { id: 'h2', name: 'CAP Casanova', kind: 'cap', address: 'Rosselló 161', lat: 41.3905, lng: 2.154 },
        { id: 'h3', name: 'CUAP Peracamps', kind: 'cuap', address: 'Drassanes 13', lat: 41.3765, lng: 2.1722 }
      ],
      parks: [
        { id: 'p1', name: 'Jardins de Montserrat', address: 'Rosselló 152', lat: 41.3901, lng: 2.1558 }
      ]
    };

    const excellent = evaluateEssentialServices(POINT, { status: 'ok', fetchedAt: TS, data: dataset });
    expect(excellent.accessLevel).toBe('excellent');
    expect(excellent.transportIn500mCount).toBe(2);
    expect(excellent.nearbyTransport).toHaveLength(2);
    expect(excellent.nearestTransport?.name).toBe('FGC - Provença (C. de Provença)');
    expect(excellent.nearbyTransport[1]?.name).toBe('Metro (L3, L5) - Diagonal');
    expect(excellent.parksIn500mCount).toBe(1);
    expect(excellent.healthIn750mCount).toBe(2);
    expect(excellent.nearbyHealth.map((h) => h.kind)).toEqual(['cap', 'cuap']);
    expect(Number.isFinite(excellent.nearestTransport?.lat)).toBe(true);
    expect(Number.isFinite(excellent.nearestTransport?.lng)).toBe(true);
    expect(Number.isFinite(excellent.nearestHealth?.lat)).toBe(true);
    expect(Number.isFinite(excellent.nearestPark?.lng)).toBe(true);

    const good = evaluateEssentialServices(POINT, {
      status: 'ok',
      fetchedAt: TS,
      data: {
        transports: [{ id: 'f1', name: 'Far Metro', mode: 'metro', lat: 41.3975, lng: 2.1592 }],
        healthCenters: [],
        parks: []
      }
    });
    expect(good.accessLevel).toBe('good');

    const moderate = evaluateEssentialServices(POINT, {
      status: 'ok',
      fetchedAt: TS,
      data: {
        transports: [{ id: 'vf1', name: 'Very Far', mode: 'metro', lat: 41.405, lng: 2.1592 }],
        healthCenters: [],
        parks: []
      }
    });
    expect(moderate.accessLevel).toBe('moderate');

    const unavailable = evaluateEssentialServices(POINT, {
      status: 'unavailable',
      fetchedAt: null,
      data: null
    });
    expect(unavailable.accessLevel).toBe('unavailable');
    expect(unavailable.nearestTransport).toBeNull();
  });

  it('handles full fetch, partial degradation (stale) and total failure (unavailable)', async () => {
    const dir = await makeTempDir();
    const cache = new DiskCacheStore(dir);
    const logger = new ErrorLogger(dir);

    const transportsCsv =
      '"CODI_CAPA","LONGITUD","LATITUD","EQUIPAMENT"\n"K001","2.1597","41.3936","Metro - Diagonal"\n';
    const healthBytes = encodeUtf16LeWithBom(
      'register_id,name,institution_name,addresses_road_name,addresses_start_street_number,secondary_filters_name,geo_epgs_4326_lat,geo_epgs_4326_lon\n' +
        '\uFEFF101,CAP Manso,,C. Manso,19,CAPs,41.3779,2.1628\n'
    );
    const parksBytes = encodeUtf16LeWithBom(
      'register_id,name,addresses_road_name,addresses_start_street_number,geo_epgs_4326_lat,geo_epgs_4326_lon\n' +
        '\uFEFF201,Jardins de Montserrat,C. Rosselló,152,41.3901,2.1558\n'
    );

    const okEnv = await fetchEssentialServicesDataset({
      cache,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async (url) => {
        const u = String(url);
        if (u.includes('e07dec0d')) return new Response(transportsCsv, { status: 200 });
        if (u.includes('9e135848')) return new Response(Buffer.from(healthBytes), { status: 200 });
        return new Response(Buffer.from(parksBytes), { status: 200 });
      }
    });
    expect(okEnv.status).toBe('ok');
    expect(okEnv.data?.transports).toHaveLength(1);
    expect(okEnv.data?.healthCenters).toHaveLength(1);
    expect(okEnv.data?.parks).toHaveLength(1);

    const cache2 = new DiskCacheStore(await makeTempDir());
    const staleEnv = await fetchEssentialServicesDataset({
      cache: cache2,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async (url) => {
        if (String(url).includes('e07dec0d')) return new Response(transportsCsv, { status: 200 });
        return new Response('down', { status: 404 });
      }
    });
    expect(staleEnv.status).toBe('stale');
    expect(staleEnv.data?.transports).toHaveLength(1);
    expect(staleEnv.data?.healthCenters).toHaveLength(0);

    const cache3 = new DiskCacheStore(await makeTempDir());
    const failEnv = await fetchEssentialServicesDataset({
      cache: cache3,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async () => new Response('down', { status: 404 })
    });
    expect(failEnv.status).toBe('unavailable');
    expect(failEnv.data).toBeNull();

    // Ensure HTTP 200 maintenance HTML never overwrites a valid cached dataset.
    const cache4 = new DiskCacheStore(await makeTempDir());
    await cache4.write(
      'transports_v3',
      [{ id: 'cached-1', name: 'Metro - Diagonal', mode: 'metro', lat: 41.3936, lng: 2.1597 }],
      0,
      Date.now() - 10_000
    );
    const guardEnv = await fetchEssentialServicesDataset({
      cache: cache4,
      logger,
      ttlSec: 60,
      timeoutMs: 1000,
      fetchImpl: async () => new Response('<html>maintenance</html>', { status: 200 })
    });
    expect(guardEnv.status).toBe('stale');
    expect(guardEnv.data?.transports).toHaveLength(1);
    expect(guardEnv.data?.transports[0]?.name).toBe('Metro - Diagonal');
  });
});
