import { parseCsv } from '../../domain/csv.js';
import { isInsideBarcelona } from '../../domain/geo.js';
import type {
  DatasetEnvelope,
  NoiseSegment,
  NoiseTerracesDataset,
  TerraceRecord
} from '../../domain/types.js';
import { extractUtmWktCentroid } from '../../domain/utm.js';
import type { DiskCacheStore } from '../cache.js';
import { fetchText, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { loadWithResilientCache } from './cachedDataset.js';
import { OFFICIAL_URLS } from './catalog.js';

export function parseTerracesCsv(csvText: string): TerraceRecord[] {
  const rows = parseCsv(csvText, ';');
  const records: TerraceRecord[] = [];
  for (const row of rows) {
    const lat = Number(row.LATITUD);
    const lng = Number(row.LONGITUD);
    if (!isInsideBarcelona(lat, lng)) {
      continue;
    }
    const tables = Number(row.TAULES);
    const chairs = Number(row.CADIRES);
    records.push({
      address: (row.EMPLACAMENT ?? '').trim(),
      neighborhood: (row.NOM_BARRI ?? '').trim(),
      district: (row.NOM_DISTRICTE ?? '').trim(),
      tables: Number.isFinite(tables) ? Math.round(tables) : 0,
      chairs: Number.isFinite(chairs) ? Math.round(chairs) : 0,
      validity: (row.VIGENCIA ?? '').trim(),
      lat,
      lng
    });
  }
  return records;
}

export function parseNoiseTramerCsv(csvText: string): NoiseSegment[] {
  const rows = parseCsv(csvText, ',');
  const segments: NoiseSegment[] = [];
  for (const row of rows) {
    const coords = extractUtmWktCentroid(row.GEOM_WKT);
    if (!coords || !isInsideBarcelona(coords.lat, coords.lng)) {
      continue;
    }
    segments.push({
      id: (row.TRAM ?? '').trim(),
      lat: Number(coords.lat.toFixed(6)),
      lng: Number(coords.lng.toFixed(6)),
      day: (row.TOTAL_D ?? '').trim(),
      evening: (row.TOTAL_E ?? '').trim(),
      night: (row.TOTAL_N ?? '').trim(),
      lden: (row.TOTAL_DEN ?? '').trim(),
      nightlife: (row.OCI_N ?? '').trim()
    });
  }
  return segments;
}

export async function fetchNoiseTerracesDataset(params: {
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlTerracesSec: number;
  ttlNoiseSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): Promise<DatasetEnvelope<NoiseTerracesDataset>> {
  const [terracesEnv, noiseEnv] = await Promise.all([
    loadWithResilientCache({
      cacheKey: 'terraces_v1',
      ttlSec: params.ttlTerracesSec,
      cache: params.cache,
      logger: params.logger,
      loader: async () => {
        const csv = await fetchText(OFFICIAL_URLS.terracesCsv, params.timeoutMs, params.fetchImpl);
        return parseTerracesCsv(csv);
      }
    }),
    loadWithResilientCache({
      cacheKey: 'noise_tramer_v1',
      ttlSec: params.ttlNoiseSec,
      cache: params.cache,
      logger: params.logger,
      loader: async () => {
        const csv = await fetchText(
          OFFICIAL_URLS.noiseTramerCsv,
          Math.max(params.timeoutMs, 15000),
          params.fetchImpl
        );
        return parseNoiseTramerCsv(csv);
      }
    })
  ]);

  if (!terracesEnv.data && !noiseEnv.data) {
    const errMsg = [noiseEnv.error, terracesEnv.error].filter(Boolean).join('; ');
    const res: DatasetEnvelope<NoiseTerracesDataset> = {
      status: 'unavailable',
      fetchedAt: null,
      data: null
    };
    if (errMsg) {
      res.error = errMsg;
    }
    return res;
  }

  const status =
    terracesEnv.status === 'stale' ||
    noiseEnv.status === 'stale' ||
    terracesEnv.status === 'unavailable' ||
    noiseEnv.status === 'unavailable'
      ? 'stale'
      : 'ok';

  const errMsg = [noiseEnv.error, terracesEnv.error].filter(Boolean).join('; ');
  const result: DatasetEnvelope<NoiseTerracesDataset> = {
    status,
    fetchedAt: terracesEnv.fetchedAt ?? noiseEnv.fetchedAt,
    data: {
      noiseSegments: noiseEnv.data ?? [],
      terraces: terracesEnv.data ?? []
    }
  };
  if (errMsg) {
    result.error = errMsg;
  }
  return result;
}
