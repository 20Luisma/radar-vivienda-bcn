import type { SearchSuggestion } from '../../domain/types.js';
import type { FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { OFFICIAL_URLS } from './catalog.js';
import {
  normalizeBarcelonaQuery,
  parseCartociudadResults,
  parseIcgcResults,
  parseNominatimResults,
  type IcgcFeatureCollection
} from './geocoderParsers.js';

export {
  normalizeBarcelonaQuery,
  parseCartociudadResults,
  parseIcgcResults,
  parseNominatimResults
};

const ICGC_COOLDOWN_MS = 60_000;
const GEOCODER_USER_AGENT = 'radar-vivienda-bcn/1.0 (https://viviendabcn.creawebes.com)';
const BCN_VIEWBOX = '2.05,41.475,2.235,41.315';

let icgcUnavailableUntilMs = 0;

function buildBarcelonaQuery(raw: string): string {
  return /barcelona/i.test(raw) ? raw : `${raw}, Barcelona`;
}

async function fetchJsonFast<T>(
  url: string,
  timeoutMs: number,
  fetchImpl: FetchImpl = globalThis.fetch,
  extraHeaders?: Record<string, string>
): Promise<T> {
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': GEOCODER_USER_AGENT,
      ...extraHeaders
    },
    signal: AbortSignal.timeout(Math.min(timeoutMs, 3500))
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  return (await response.json()) as T;
}

/** Searches Barcelona addresses using ICGC first, falling back to CartoCiudad (IGN) and Nominatim. */
export async function searchBarcelonaAddresses(params: {
  query: string;
  timeoutMs: number;
  logger: ErrorLogger;
  fetchImpl?: FetchImpl;
}): Promise<SearchSuggestion[]> {
  const normalized = normalizeBarcelonaQuery(params.query);
  if (!normalized) {
    return [];
  }
  const useCooldown = params.fetchImpl === undefined;
  const icgcReady = !useCooldown || Date.now() >= icgcUnavailableUntilMs;

  if (icgcReady) {
    const icgcUrl = `${OFFICIAL_URLS.icgcGeocoder}?text=${encodeURIComponent(normalized)}&municipi=Barcelona&layers=address&size=10`;
    try {
      const payload = await fetchJsonFast<IcgcFeatureCollection>(
        icgcUrl,
        params.timeoutMs,
        params.fetchImpl
      );
      const parsed = parseIcgcResults(payload);
      if (parsed.length > 0) {
        return parsed;
      }
    } catch (err) {
      if (useCooldown) {
        icgcUnavailableUntilMs = Date.now() + ICGC_COOLDOWN_MS;
      }
      params.logger.warn('geocoder_icgc_failed', {
        query: params.query,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  const bcnQuery = buildBarcelonaQuery(normalized);
  try {
    const cartoUrl = `${OFFICIAL_URLS.cartociudadCandidates}?q=${encodeURIComponent(bcnQuery)}&limit=8&countrycodes=es`;
    const cartoPayload = await fetchJsonFast<unknown>(cartoUrl, params.timeoutMs, params.fetchImpl);
    const cartoParsed = parseCartociudadResults(cartoPayload);
    if (cartoParsed.length > 0) {
      return cartoParsed;
    }
  } catch (err) {
    params.logger.warn('geocoder_cartociudad_failed', {
      query: params.query,
      error: err instanceof Error ? err.message : String(err)
    });
  }

  try {
    const nomUrl = `${OFFICIAL_URLS.nominatimSearch}?format=jsonv2&addressdetails=1&bounded=1&viewbox=${BCN_VIEWBOX}&limit=8&q=${encodeURIComponent(bcnQuery)}`;
    const nomPayload = await fetchJsonFast<unknown>(nomUrl, params.timeoutMs, params.fetchImpl, {
      'Accept-Language': 'ca,es'
    });
    return parseNominatimResults(nomPayload);
  } catch (err) {
    params.logger.error('geocoder_fallback_failed', err, { query: params.query });
    return [];
  }
}
