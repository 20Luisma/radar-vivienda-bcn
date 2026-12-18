export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  cacheDir: string;
  logDir: string;
  cacheTtlRealtimeSec: number;
  cacheTtlDailySec: number;
  fetchTimeoutMs: number;
  offlineFixtures: boolean;
  sentryDsn: string;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    return fallback;
  }
  return Math.floor(n);
}

/** Loads application configuration from environment variables with safe local defaults. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: parsePositiveInt(env.PORT, 4180),
    host: env.HOST?.trim() || '127.0.0.1',
    nodeEnv: env.NODE_ENV?.trim() || 'development',
    cacheDir: env.CACHE_DIR?.trim() || './storage/.cache',
    logDir: env.LOG_DIR?.trim() || './storage/logs',
    cacheTtlRealtimeSec: parsePositiveInt(env.CACHE_TTL_REALTIME_SEC, 300),
    cacheTtlDailySec: parsePositiveInt(env.CACHE_TTL_DAILY_SEC, 86400),
    fetchTimeoutMs: parsePositiveInt(env.FETCH_TIMEOUT_MS, 8000),
    offlineFixtures: env.OFFLINE_FIXTURES === 'true',
    sentryDsn: env.SENTRY_DSN?.trim() || ''
  };
}
