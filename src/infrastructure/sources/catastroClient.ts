import type { CatastroBuilding, Coordinates, DatasetEnvelope } from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { type FetchImpl, fetchJson } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { OFFICIAL_URLS } from './catalog.js';
import { buildCatastroSedeUrl } from './catastroParcelParser.js';
import {
  type CatastroParcelMatch,
  parseCatastroBuildingDetail,
  parseCatastroNearestParcel
} from './catastroParser.js';

export { type CatastroParcelMatch, parseCatastroBuildingDetail, parseCatastroNearestParcel };

const EMPTY_PARCEL_TTL_SEC = 24 * 60 * 60;
const DEFAULT_COORD_TIMEOUT_MS = 7_000;
const DEFAULT_DNPRC_WAIT_MS = 6_500;
const DEFAULT_DNPRC_BG_TIMEOUT_MS = 25_000;

type DnprcOutcome =
  | { ok: true; fetchedAt: string; data: CatastroBuilding | null }
  | { ok: false; error: string };

const dnprcInFlight = new Map<string, Promise<DnprcOutcome>>();

export interface FetchCatastroOptions {
  point: Coordinates;
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  dnprcWaitMs?: number;
  dnprcBackgroundTimeoutMs?: number;
  fetchImpl?: FetchImpl;
}

function buildParcelFallbackBuilding(parcel: CatastroParcelMatch): CatastroBuilding {
  return {
    cadastralRef: parcel.cadastralRef,
    address: parcel.address,
    distanceMeters: parcel.distanceMeters,
    yearBuilt: null,
    builtAreaM2: null,
    avgResidentialAreaM2: null,
    primaryUse: null,
    totalUnits: 0,
    residentialUnits: 0,
    commercialUnits: 0,
    sedeUrl: buildCatastroSedeUrl(parcel.pc1, parcel.pc2)
  };
}

function startDnprcBackground(
  key: string,
  parcel: CatastroParcelMatch,
  opts: FetchCatastroOptions,
  bgTimeoutMs: number
): Promise<DnprcOutcome> {
  const existing = dnprcInFlight.get(key);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<DnprcOutcome> => {
    try {
      const dnprcUrl = `${OFFICIAL_URLS.catastroDnprc}?RefCat=${encodeURIComponent(parcel.cadastralRef)}`;
      const dnprcPayload = await fetchJson<unknown>(dnprcUrl, bgTimeoutMs, opts.fetchImpl);
      const building = parseCatastroBuildingDetail(dnprcPayload, parcel);
      const ttl = building ? opts.ttlSec : EMPTY_PARCEL_TTL_SEC;
      const fetchedAt = await opts.cache.write<CatastroBuilding | null>(key, building, ttl);
      return { ok: true, fetchedAt, data: building };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      opts.logger.warn('catastro_dnprc_failed', {
        key,
        refCat: parcel.cadastralRef,
        error: message
      });
      return { ok: false, error: message };
    }
  })().finally(() => {
    dnprcInFlight.delete(key);
  });

  dnprcInFlight.set(key, task);
  return task;
}

/** Fetches cadastral building metadata with 30-day disk cache and non-blocking DNPRC fallback. */
export async function fetchCatastroBuilding(
  opts: FetchCatastroOptions
): Promise<DatasetEnvelope<CatastroBuilding>> {
  const key = `catastro_v1_${Math.round(opts.point.lat * 10000)}_${Math.round(opts.point.lng * 10000)}`;
  const cached = await opts.cache.read<CatastroBuilding | null>(key);
  if (cached?.fresh) {
    return { status: 'ok', fetchedAt: cached.fetchedAt, data: cached.data };
  }

  const coordTimeout = Math.min(opts.timeoutMs, DEFAULT_COORD_TIMEOUT_MS);
  const waitMs = opts.dnprcWaitMs ?? Math.min(opts.timeoutMs, DEFAULT_DNPRC_WAIT_MS);
  const bgTimeoutMs = opts.dnprcBackgroundTimeoutMs ?? DEFAULT_DNPRC_BG_TIMEOUT_MS;

  let parcel: CatastroParcelMatch | null;
  try {
    const coordUrl =
      `${OFFICIAL_URLS.catastroRcCoorDist}?CoorX=${encodeURIComponent(String(opts.point.lng))}` +
      `&CoorY=${encodeURIComponent(String(opts.point.lat))}&SRS=EPSG:4326`;
    const coordPayload = await fetchJson<unknown>(coordUrl, coordTimeout, opts.fetchImpl);
    parcel = parseCatastroNearestParcel(coordPayload);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    opts.logger.warn('catastro_fetch_failed', { key, error: message });
    if (cached) {
      return { status: 'stale', fetchedAt: cached.fetchedAt, data: cached.data, error: message };
    }
    return { status: 'unavailable', fetchedAt: null, data: null, error: message };
  }

  if (!parcel) {
    const fetchedAt = await opts.cache.write<CatastroBuilding | null>(
      key,
      null,
      EMPTY_PARCEL_TTL_SEC
    );
    return { status: 'ok', fetchedAt, data: null };
  }

  const dnprcTask = startDnprcBackground(key, parcel, opts, bgTimeoutMs);
  let waitTimer: ReturnType<typeof setTimeout> | undefined;
  const raceResult = await Promise.race([
    dnprcTask,
    new Promise<'pending'>((resolve) => {
      waitTimer = setTimeout(() => resolve('pending'), waitMs);
    })
  ]).finally(() => {
    if (waitTimer !== undefined) {
      clearTimeout(waitTimer);
    }
  });

  if (raceResult === 'pending') {
    return {
      status: 'stale',
      fetchedAt: cached?.fetchedAt ?? null,
      data: cached?.data ?? buildParcelFallbackBuilding(parcel),
      error: 'Catastro DNPRC en curso en segundo plano; datos completos disponibles en la siguiente consulta.'
    };
  }
  if (raceResult.ok) {
    return { status: 'ok', fetchedAt: raceResult.fetchedAt, data: raceResult.data };
  }
  return {
    status: 'stale',
    fetchedAt: cached?.fetchedAt ?? null,
    data: cached?.data ?? buildParcelFallbackBuilding(parcel),
    error: raceResult.error
  };
}
