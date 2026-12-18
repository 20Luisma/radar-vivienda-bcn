import { parseCsv } from '../../domain/csv.js';
import { isInsideBarcelona } from '../../domain/geo.js';
import type { DatasetEnvelope, HutRecord } from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { fetchText, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { loadWithResilientCache } from './cachedDataset.js';
import { OFFICIAL_URLS } from './catalog.js';

function formatHutAddress(row: Record<string, string>): string {
  const street = [row.TIPUS_CARRER, row.CARRER].filter(Boolean).join(' ').trim();
  const num1 = [row.NUM1, row.LLETRA1].filter(Boolean).join('');
  const num2 = [row.NUM2, row.LLETRA2].filter(Boolean).join('');
  const numPart = num2 && num2 !== num1 ? `${num1}-${num2}` : num1;
  return [street, numPart].filter(Boolean).join(', ').trim();
}

export function parseHutsCsv(csvText: string): HutRecord[] {
  const rows = parseCsv(csvText, ',');
  const records: HutRecord[] = [];

  for (const row of rows) {
    const lat = Number(row.LATITUD_Y);
    const lng = Number(row.LONGITUD_X);
    if (!isInsideBarcelona(lat, lng)) {
      continue;
    }
    const placesRaw = Number(row.NUMERO_PLACES);
    records.push({
      expedient: row.N_EXPEDIENT ?? '',
      license: row.NUMERO_REGISTRE_GENERALITAT ?? '',
      address: formatHutAddress(row),
      neighborhood: (row.NOM_BARRI ?? '').trim(),
      district: (row.NOM_DISTRICTE ?? '').trim(),
      places: Number.isFinite(placesRaw) && placesRaw > 0 ? placesRaw : 0,
      lat,
      lng
    });
  }
  return records;
}

export async function fetchHutsDataset(params: {
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): Promise<DatasetEnvelope<HutRecord[]>> {
  return loadWithResilientCache({
    cacheKey: 'huts_v1',
    ttlSec: params.ttlSec,
    cache: params.cache,
    logger: params.logger,
    loader: async () => {
      const csv = await fetchText(OFFICIAL_URLS.hutsCsv, params.timeoutMs, params.fetchImpl);
      return parseHutsCsv(csv);
    }
  });
}
