import type {
  DatasetEnvelope,
  EnergyCertificateRecord,
  EnergyRating
} from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { type FetchImpl, fetchJson } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { OFFICIAL_URLS } from './catalog.js';

const REF14_RE = /^[0-9A-Za-z]{14}$/;
const VALID_RATINGS = new Set<string>(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
const MONTH_TTL_SEC = 30 * 24 * 60 * 60;
const EMPTY_TTL_SEC = 24 * 60 * 60;

export interface FetchEnergyOptions {
  cadastralRef: string | null;
  cache: DiskCacheStore;
  logger: ErrorLogger;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}

function normalizeText(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseRating(value: unknown): EnergyRating | null {
  if (typeof value !== 'string') {
    return null;
  }
  const clean = value.trim().toUpperCase();
  return VALID_RATINGS.has(clean) ? (clean as EnergyRating) : null;
}

function parseNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') {
    return null;
  }
  const normalized = value.trim().replace(',', '.');
  if (normalized === '') {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function parseBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') {
    return value;
  }
  const norm = normalizeText(value);
  if (norm === 'si' || norm === 's' || norm === 'true' || norm === '1') {
    return true;
  }
  if (norm === 'no' || norm === 'n' || norm === 'false' || norm === '0') {
    return false;
  }
  return null;
}

function parseDateIso(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (isoMatch) {
    return isoMatch[1] ?? null;
  }
  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(trimmed);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  }
  return null;
}

function classifyRecordKind(
  useNorm: string,
  pisNorm: string
): 'building' | 'dwelling' | null {
  if (!useNorm || useNorm.includes('terciar') || pisNorm.startsWith('local')) {
    return null;
  }
  if (useNorm.includes('individual')) {
    return 'dwelling';
  }
  if (useNorm.includes('bloc') || useNorm.includes('bloque') || useNorm.includes('unifamiliar')) {
    return 'building';
  }
  return null;
}

/**
 * Parses ICAEN Socrata JSON rows into residential energy certificate records.
 * Excludes tertiary and "local" rows, omits floor/door fields (privacy),
 * and ignores `cost_anual_aproximat_d_energia` due to upstream unit anomalies.
 */
export function parseIcaenEnergyPayload(payload: unknown): EnergyCertificateRecord[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  const records: EnergyCertificateRecord[] = [];
  for (const item of payload) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const row = item as Record<string, unknown>;
    const rawUse = typeof row['us_edifici'] === 'string' ? row['us_edifici'].trim() : '';
    const kind = classifyRecordKind(normalizeText(rawUse), normalizeText(row['pis']));
    if (!kind) {
      continue;
    }
    const consumptionRating = parseRating(row['qualificaci_de_consum_d']);
    const emissionsRating = parseRating(row['qualificacio_d_emissions']);
    if (!consumptionRating && !emissionsRating) {
      continue;
    }
    records.push({
      kind,
      useLabel: rawUse,
      registeredDate: parseDateIso(row['data_entrada']),
      consumptionRating,
      primaryEnergyKwhM2: parseNumber(row['energia_prim_ria_no_renovable']),
      emissionsRating,
      co2EmissionsKgM2: parseNumber(row['emissions_de_co2']),
      heatingDemandKwhM2: parseNumber(row['energia_calefacci_demanda']),
      coolingDemandKwhM2: parseNumber(row['energia_refrigeraci_demanda']),
      insulationValue: parseNumber(row['valor_aillaments']),
      insulationCteRef: parseNumber(row['valor_aillaments_cte']),
      windowsValue: parseNumber(row['valor_finestres']),
      windowsCteRef: parseNumber(row['valor_finestres_cte']),
      solarThermal: parseBoolean(row['solar_termica']),
      solarPv: parseBoolean(row['solar_fotovoltaica']),
      energyRehab: parseBoolean(row['rehabilitacio_energetica'])
    });
  }
  return records;
}

/** Fetches official ICAEN energy certificates by 14-character cadastral parcel reference. */
export async function fetchEnergyCertificates(
  opts: FetchEnergyOptions
): Promise<DatasetEnvelope<EnergyCertificateRecord[]>> {
  const ref = opts.cadastralRef?.trim().toUpperCase() ?? '';
  if (!REF14_RE.test(ref)) {
    return { status: 'ok', fetchedAt: null, data: [] };
  }

  const key = `energy_v1_${ref}`;
  const cached = await opts.cache.read<EnergyCertificateRecord[]>(key);
  if (cached?.fresh) {
    return { status: 'ok', fetchedAt: cached.fetchedAt, data: cached.data };
  }

  const effectiveTimeout = Math.min(opts.timeoutMs, 6000);
  const whereClause = `starts_with(referencia_cadastral,'${ref}')`;
  const url =
    `${OFFICIAL_URLS.icaenEnergyJson}?$limit=100` +
    `&$where=${encodeURIComponent(whereClause)}` +
    `&$order=${encodeURIComponent('data_entrada DESC')}`;

  try {
    const payload = await fetchJson<unknown>(url, effectiveTimeout, opts.fetchImpl);
    if (!Array.isArray(payload)) {
      throw new Error('ICAEN returned non-array payload');
    }
    const records = parseIcaenEnergyPayload(payload);
    const ttl = records.length > 0 ? MONTH_TTL_SEC : EMPTY_TTL_SEC;
    const fetchedAt = await opts.cache.write<EnergyCertificateRecord[]>(key, records, ttl);
    return { status: 'ok', fetchedAt, data: records };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    opts.logger.warn('energy_fetch_failed', { key, error: message });
    if (cached) {
      return { status: 'stale', fetchedAt: cached.fetchedAt, data: cached.data, error: message };
    }
    return { status: 'unavailable', fetchedAt: null, data: null, error: message };
  }
}
