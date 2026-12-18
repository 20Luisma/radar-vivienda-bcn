import type { DatasetEnvelope } from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import type { ErrorLogger } from '../logger.js';

export interface CachedFetchOptions<T> {
  cacheKey: string;
  ttlSec: number;
  cache: DiskCacheStore;
  logger: ErrorLogger;
  loader: () => Promise<T>;
}

/** Cache-first resilient loader with stale-cache fallback and fail-safe degradation. */
export async function loadWithResilientCache<T>(
  opts: CachedFetchOptions<T>
): Promise<DatasetEnvelope<T>> {
  const cached = await opts.cache.read<T>(opts.cacheKey);
  if (cached?.fresh) {
    return {
      status: 'ok',
      fetchedAt: cached.fetchedAt,
      data: cached.data
    };
  }

  try {
    const data = await opts.loader();
    const fetchedAt = await opts.cache.write(opts.cacheKey, data, opts.ttlSec);
    return {
      status: 'ok',
      fetchedAt,
      data
    };
  } catch (err) {
    opts.logger.error(`source_fetch_failed:${opts.cacheKey}`, err, { cacheKey: opts.cacheKey });
    if (cached) {
      return {
        status: 'stale',
        fetchedAt: cached.fetchedAt,
        data: cached.data,
        error: err instanceof Error ? err.message : String(err)
      };
    }
    return {
      status: 'unavailable',
      fetchedAt: null,
      data: null,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
