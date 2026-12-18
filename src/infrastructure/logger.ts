import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const SENSITIVE_KEY_RE = /(authorization|token|password|dsn|secret|cookie|apikey|api_key)/i;

function sanitizeMeta(meta: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!meta) {
    return {};
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    clean[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : v;
  }
  return clean;
}

export interface LogEntry {
  ts: string;
  level: 'info' | 'warn' | 'error';
  event: string;
  message?: string;
  meta: Record<string, unknown>;
}

/** Fail-safe structured JSONL logger with optional non-blocking Sentry hook. */
export class ErrorLogger {
  private readonly logFile: string;
  private readonly sentryDsn: string;
  private dirReady = false;

  constructor(logDir: string, sentryDsn = '') {
    this.logFile = path.join(logDir, 'app.jsonl');
    this.sentryDsn = sentryDsn;
  }

  info(event: string, meta?: Record<string, unknown>): void {
    void this.writeEntry({
      ts: new Date().toISOString(),
      level: 'info',
      event,
      meta: sanitizeMeta(meta)
    });
  }

  warn(event: string, meta?: Record<string, unknown>): void {
    void this.writeEntry({
      ts: new Date().toISOString(),
      level: 'warn',
      event,
      meta: sanitizeMeta(meta)
    });
  }

  error(event: string, err: unknown, meta?: Record<string, unknown>): void {
    const message = err instanceof Error ? err.message : String(err);
    const entry: LogEntry = {
      ts: new Date().toISOString(),
      level: 'error',
      event,
      message,
      meta: sanitizeMeta(meta)
    };
    void this.writeEntry(entry);
    if (this.sentryDsn) {
      this.notifySentry(entry);
    }
  }

  private async writeEntry(entry: LogEntry): Promise<void> {
    try {
      if (!this.dirReady) {
        await mkdir(path.dirname(this.logFile), { recursive: true });
        this.dirReady = true;
      }
      await appendFile(this.logFile, `${JSON.stringify(entry)}\n`, 'utf8');
    } catch {
      // Fail-safe: logging must never crash or throw into request handlers.
    }
  }

  private notifySentry(_entry: LogEntry): void {
    // Placeholder non-blocking hook; avoids external network calls in offline/sandbox runs.
  }
}
