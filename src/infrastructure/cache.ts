import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

interface StoredCachePayload<T> {
  fetchedAt: string;
  expiresAtMs: number;
  data: T;
}

export interface CacheReadResult<T> {
  data: T;
  fetchedAt: string;
  fresh: boolean;
}

/** Atomic JSON file cache store with TTL and stale-read fallback. */
export class DiskCacheStore {
  constructor(private readonly cacheDir: string) {}

  private filePath(key: string): string {
    const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
    return path.join(this.cacheDir, `${safeKey}.json`);
  }

  async read<T>(key: string, nowMs = Date.now()): Promise<CacheReadResult<T> | null> {
    try {
      const raw = await readFile(this.filePath(key), 'utf8');
      const parsed = JSON.parse(raw) as StoredCachePayload<T>;
      if (!parsed || typeof parsed.fetchedAt !== 'string' || typeof parsed.expiresAtMs !== 'number') {
        return null;
      }
      return {
        data: parsed.data,
        fetchedAt: parsed.fetchedAt,
        fresh: nowMs <= parsed.expiresAtMs
      };
    } catch {
      return null;
    }
  }

  async write<T>(key: string, data: T, ttlSec: number, nowMs = Date.now()): Promise<string> {
    const fetchedAt = new Date(nowMs).toISOString();
    const payload: StoredCachePayload<T> = {
      fetchedAt,
      expiresAtMs: nowMs + ttlSec * 1000,
      data
    };
    await mkdir(this.cacheDir, { recursive: true });
    const target = this.filePath(key);
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, JSON.stringify(payload), 'utf8');
    await rename(tmp, target);
    return fetchedAt;
  }
}
