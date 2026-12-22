import { parseCsv } from '../../domain/csv.js';
import { isInsideBarcelona } from '../../domain/geo.js';
import type {
  DatasetEnvelope,
  EssentialServicesDataset,
  HealthCenterRecord,
  ParkRecord,
  TransportMode,
  TransportStopRecord
} from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { fetchText, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { loadWithResilientCache } from './cachedDataset.js';
import { OFFICIAL_URLS } from './catalog.js';

const TRANSPORT_LAYER_MAP: Record<string, TransportMode> = {
  K001: 'metro',
  K002: 'fgc',
  K003: 'rodalies',
  K004: 'rodalies',
  K011: 'tram'
};

function stripBom(raw: string | undefined): string {
  return (raw ?? '').replace(/^\uFEFF/, '').replace(/<[^>]*>/g, '').trim();
}

function formatOpenDataAddress(row: Record<string, string>): string | null {
  const street = stripBom(row.addresses_road_name);
  if (!street) {
    return null;
  }
  const num = stripBom(row.addresses_start_street_number);
  if (!num || num === '9999') {
    return street;
  }
  return `${street}, ${num}`;
}

export function parseTransportsCsv(csvText: string): TransportStopRecord[] {
  const rows = parseCsv(csvText, ',');
  const records: TransportStopRecord[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row) {
      continue;
    }
    const code = stripBom(row.CODI_CAPA).toUpperCase();
    const mode = TRANSPORT_LAYER_MAP[code];
    if (!mode) {
      continue;
    }
    const lat = Number(stripBom(row.LATITUD));
    const lng = Number(stripBom(row.LONGITUD));
    if (!isInsideBarcelona(lat, lng)) {
      continue;
    }
    const name = stripBom(row.EQUIPAMENT)
      .replace(/\s*-\s*$/, '')
      .replace(/\s*\([^)]*\)\s*$/, '')
      .replace(/\s*-\s*$/, '')
      .trim();
    if (!name) {
      continue;
    }
    records.push({
      id: `${code}_${i}`,
      name,
      mode,
      lat,
      lng
    });
  }
  return records;
}

export function parseHealthCentersCsv(csvText: string): HealthCenterRecord[] {
  const rows = parseCsv(csvText, ',');
  const seenIds = new Set<string>();
  const records: HealthCenterRecord[] = [];
  for (const row of rows) {
    const id = stripBom(row.register_id);
    if (!id || seenIds.has(id)) {
      continue;
    }
    const lat = Number(stripBom(row.geo_epgs_4326_lat));
    const lng = Number(stripBom(row.geo_epgs_4326_lon));
    if (!isInsideBarcelona(lat, lng)) {
      continue;
    }
    const filterLabel = stripBom(row.secondary_filters_name).toLowerCase();
    const isCuap = filterLabel.includes('cuap') || filterLabel.includes('urgències');
    const isCap = filterLabel.includes('cap') || filterLabel.includes('atenció primària');
    if (!isCap && !isCuap) {
      continue;
    }
    const rawName = stripBom(row.name);
    const institution = stripBom(row.institution_name);
    const name = rawName || institution;
    if (!name) {
      continue;
    }
    seenIds.add(id);
    records.push({
      id,
      name,
      kind: isCuap ? 'cuap' : 'cap',
      address: formatOpenDataAddress(row),
      lat,
      lng
    });
  }
  return records;
}

export function parseParksCsv(csvText: string): ParkRecord[] {
  const rows = parseCsv(csvText, ',');
  const seenIds = new Set<string>();
  const records: ParkRecord[] = [];
  for (const row of rows) {
    const id = stripBom(row.register_id);
    if (!id || seenIds.has(id)) {
      continue;
    }
    const lat = Number(stripBom(row.geo_epgs_4326_lat));
    const lng = Number(stripBom(row.geo_epgs_4326_lon));
    if (!isInsideBarcelona(lat, lng)) {
      continue;
    }
    const name = stripBom(row.name);
    if (!name) {
      continue;
    }
    seenIds.add(id);
    records.push({
      id,
      name,
      address: formatOpenDataAddress(row),
      lat,
      lng
    });
  }
  return records;
}

export async function fetchEssentialServicesDataset(params: {
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): Promise<DatasetEnvelope<EssentialServicesDataset>> {
  const [transportsEnv, healthEnv, parksEnv] = await Promise.all([
    loadWithResilientCache({
      cacheKey: 'transports_v3',
      ttlSec: params.ttlSec,
      cache: params.cache,
      logger: params.logger,
      loader: async () => {
        const csv = await fetchText(OFFICIAL_URLS.transportsCsv, params.timeoutMs, params.fetchImpl);
        const parsed = parseTransportsCsv(csv);
        if (parsed.length === 0) {
          throw new Error('Empty or invalid Open Data BCN CSV payload');
        }
        return parsed;
      }
    }),
    loadWithResilientCache({
      cacheKey: 'health_centers_v2',
      ttlSec: params.ttlSec,
      cache: params.cache,
      logger: params.logger,
      loader: async () => {
        const csv = await fetchText(OFFICIAL_URLS.healthCentersCsv, params.timeoutMs, params.fetchImpl);
        const parsed = parseHealthCentersCsv(csv);
        if (parsed.length === 0) {
          throw new Error('Empty or invalid Open Data BCN CSV payload');
        }
        return parsed;
      }
    }),
    loadWithResilientCache({
      cacheKey: 'parks_v1',
      ttlSec: params.ttlSec,
      cache: params.cache,
      logger: params.logger,
      loader: async () => {
        const csv = await fetchText(OFFICIAL_URLS.parksCsv, params.timeoutMs, params.fetchImpl);
        const parsed = parseParksCsv(csv);
        if (parsed.length === 0) {
          throw new Error('Empty or invalid Open Data BCN CSV payload');
        }
        return parsed;
      }
    })
  ]);

  if (!transportsEnv.data && !healthEnv.data && !parksEnv.data) {
    const errMsg = [transportsEnv.error, healthEnv.error, parksEnv.error].filter(Boolean).join('; ');
    const res: DatasetEnvelope<EssentialServicesDataset> = {
      status: 'unavailable',
      fetchedAt: null,
      data: null
    };
    if (errMsg) {
      res.error = errMsg;
    }
    return res;
  }

  const statuses = [transportsEnv.status, healthEnv.status, parksEnv.status];
  const status = statuses.some((s) => s === 'stale' || s === 'unavailable') ? 'stale' : 'ok';
  const errMsg = [transportsEnv.error, healthEnv.error, parksEnv.error].filter(Boolean).join('; ');

  const result: DatasetEnvelope<EssentialServicesDataset> = {
    status,
    fetchedAt: transportsEnv.fetchedAt ?? healthEnv.fetchedAt ?? parksEnv.fetchedAt,
    data: {
      transports: transportsEnv.data ?? [],
      healthCenters: healthEnv.data ?? [],
      parks: parksEnv.data ?? []
    }
  };
  if (errMsg) {
    result.error = errMsg;
  }
  return result;
}
