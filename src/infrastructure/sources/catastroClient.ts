import type { CatastroBuilding, Coordinates, DatasetEnvelope } from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { type FetchImpl, fetchJson } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { OFFICIAL_URLS } from './catalog.js';
import {
  type CatastroParcelMatch,
  parseCatastroBuildingDetail,
  parseCatastroNearestParcel
} from './catastroParser.js';

export { type CatastroParcelMatch, parseCatastroBuildingDetail, parseCatastroNearestParcel };

const EMPTY_PARCEL_TTL_SEC = 24 * 60 * 60;

export interface FetchCatastroOptions {
  point: Coordinates;
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}

/** Fetches cadastral building metadata for a coordinate with 30-day disk cache and safe fallback. */
export async function fetchCatastroBuilding(
  opts: FetchCatastroOptions
): Promise<DatasetEnvelope<CatastroBuilding>> {
  const key = `catastro_v1_${Math.round(opts.point.lat * 10000)}_${Math.round(opts.point.lng * 10000)}`;
  const cached = await opts.cache.read<CatastroBuilding | null>(key);
  if (cached?.fresh) {
    return { status: 'ok', fetchedAt: cached.fetchedAt, data: cached.data };
  }

  const effectiveTimeout = Math.min(opts.timeoutMs, 7000);
  try {
    const coordUrl =
      `${OFFICIAL_URLS.catastroRcCoorDist}?CoorX=${encodeURIComponent(String(opts.point.lng))}` +
      `&CoorY=${encodeURIComponent(String(opts.point.lat))}&SRS=EPSG:4326`;
    const coordPayload = await fetchJson<unknown>(coordUrl, effectiveTimeout, opts.fetchImpl);
    const parcel = parseCatastroNearestParcel(coordPayload);
    if (!parcel) {
      const fetchedAt = await opts.cache.write<CatastroBuilding | null>(
        key,
        null,
        EMPTY_PARCEL_TTL_SEC
      );
      return { status: 'ok', fetchedAt, data: null };
    }

    const dnprcUrl = `${OFFICIAL_URLS.catastroDnprc}?RefCat=${encodeURIComponent(parcel.cadastralRef)}`;
    const dnprcPayload = await fetchJson<unknown>(dnprcUrl, effectiveTimeout, opts.fetchImpl);
    const building = parseCatastroBuildingDetail(dnprcPayload, parcel);
    const ttl = building ? opts.ttlSec : EMPTY_PARCEL_TTL_SEC;
    const fetchedAt = await opts.cache.write<CatastroBuilding | null>(key, building, ttl);
    return { status: 'ok', fetchedAt, data: building };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    opts.logger.warn('catastro_fetch_failed', { key, error: message });
    if (cached) {
      return { status: 'stale', fetchedAt: cached.fetchedAt, data: cached.data, error: message };
    }
    return { status: 'unavailable', fetchedAt: null, data: null, error: message };
  }
}
