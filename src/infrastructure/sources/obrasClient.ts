import { extractWktCentroid, isInsideBarcelona } from '../../domain/geo.js';
import type { DatasetEnvelope, ObraRecord } from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { fetchJson, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { loadWithResilientCache } from './cachedDataset.js';
import { OFFICIAL_URLS } from './catalog.js';

interface RawObraItem {
  codi?: string;
  ubicacio?: string;
  nom_districte?: string;
  nom_barri?: string;
  tipusobra?: string;
  data_inici?: string | null;
  data_fi?: string | null;
  promotor?: string | null;
  estat?: string;
  titol?: string;
  descripcio?: string | null;
  url_web_obres?: string | null;
  geometria_wgs84?: string | null;
}

const ACTIVE_STATUS_RE = /^(en execuci[oó]|aturada)$/i;

function normalizeDate(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const datePart = raw.trim().slice(0, 10);
  return datePart || null;
}

export function parseActiveObras(rawItems: RawObraItem[]): ObraRecord[] {
  const byKey = new Map<string, ObraRecord>();
  for (const item of rawItems) {
    const status = (item.estat ?? '').trim();
    if (!ACTIVE_STATUS_RE.test(status)) {
      continue;
    }
    const coords = extractWktCentroid(item.geometria_wgs84);
    if (!coords || !isInsideBarcelona(coords.lat, coords.lng)) {
      continue;
    }
    const code = (item.codi ?? '').trim();
    const title = (item.titol ?? item.ubicacio ?? 'Obra pública').trim();
    const record: ObraRecord = {
      code,
      title,
      description: (item.descripcio ?? '').trim(),
      type: (item.tipusobra ?? '').trim(),
      location: (item.ubicacio ?? '').trim(),
      neighborhood: (item.nom_barri ?? '').trim(),
      district: (item.nom_districte ?? '').trim(),
      status,
      startDate: normalizeDate(item.data_inici),
      endDate: normalizeDate(item.data_fi),
      promoter: (item.promotor ?? '').trim(),
      url: item.url_web_obres?.trim() || null,
      lat: coords.lat,
      lng: coords.lng
    };
    const key = code || `${title.toLowerCase()}|${coords.lat.toFixed(4)}|${coords.lng.toFixed(4)}`;
    const existing = byKey.get(key);
    if (!existing || ((record.endDate ?? '') > (existing.endDate ?? ''))) {
      byKey.set(key, record);
    }
  }
  return [...byKey.values()];
}

export async function fetchObrasDataset(params: {
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): Promise<DatasetEnvelope<ObraRecord[]>> {
  return loadWithResilientCache({
    cacheKey: 'obras_active_v2',
    ttlSec: params.ttlSec,
    cache: params.cache,
    logger: params.logger,
    loader: async () => {
      const items = await fetchJson<RawObraItem[]>(
        OFFICIAL_URLS.obrasJson,
        Math.max(params.timeoutMs, 12000),
        params.fetchImpl
      );
      return parseActiveObras(Array.isArray(items) ? items : []);
    }
  });
}
