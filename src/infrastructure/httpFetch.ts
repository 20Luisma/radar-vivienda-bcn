export type FetchImpl = typeof globalThis.fetch;

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [450, 1200];

const hostQueues = new Map<string, Promise<void>>();

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithHostQueue<T>(url: string, task: () => Promise<T>): Promise<T> {
  let host = 'default';
  try {
    host = new URL(url).host;
  } catch {
    host = 'default';
  }
  const previous = hostQueues.get(host) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  hostQueues.set(host, previous.then(() => current));

  await previous;
  try {
    return await task();
  } finally {
    // Brief spacing prevents burst HTTP 503 throttling on Open Data BCN.
    await delay(host.includes('opendata-ajuntament.barcelona.cat') ? 220 : 0);
    release();
  }
}

/** Decodes HTTP text payloads handling UTF-16LE/BE and UTF-8 BOMs cleanly. */
export function decodeTextBuffer(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }
  const text = new TextDecoder('utf-8').decode(bytes);
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Fetches UTF-8 text from an external URL with per-host queuing, retry on 429/503, and timeout. */
export async function fetchText(
  url: string,
  timeoutMs: number,
  fetchImpl: FetchImpl = globalThis.fetch,
  extraHeaders?: Record<string, string>
): Promise<string> {
  return runWithHostQueue(url, async () => {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/csv, text/plain, */*',
          'User-Agent': 'radar-vivienda-bcn/1.0',
          ...extraHeaders
        },
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (response.ok) {
        if (typeof response.arrayBuffer === 'function') {
          return decodeTextBuffer(new Uint8Array(await response.arrayBuffer()));
        }
        return response.text();
      }

      lastError = new Error(`HTTP ${response.status} fetching ${url}`);
      const retryDelay = RETRY_DELAYS_MS[attempt];
      if (!RETRYABLE_STATUSES.has(response.status) || retryDelay === undefined) {
        throw lastError;
      }
      await delay(retryDelay);
    }
    throw lastError ?? new Error(`Failed fetching ${url}`);
  });
}

/** Fetches and parses JSON from an external URL with strict timeout and retry. */
export async function fetchJson<T>(
  url: string,
  timeoutMs: number,
  fetchImpl: FetchImpl = globalThis.fetch,
  extraHeaders?: Record<string, string>
): Promise<T> {
  const text = await fetchText(url, timeoutMs, fetchImpl, extraHeaders);
  return JSON.parse(text) as T;
}
