import { parseCsv } from '../../domain/csv.js';
import {
  normalizeTerritoryName,
  type RentDataset,
  type RentTerritorySnapshot,
  type RentTerritoryType
} from '../../domain/rent.js';
import type { DatasetEnvelope } from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { fetchJson, fetchText, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { loadWithResilientCache } from './cachedDataset.js';
import { OFFICIAL_URLS } from './catalog.js';

interface ParsedRentPoint {
  territory: string;
  territoryKey: string;
  type: RentTerritoryType;
  order: number;
  periodDate: string;
  year: number;
  quarter: number;
  value: number;
}

const TERRITORY_TYPE_MAP: Record<string, RentTerritoryType> = {
  barri: 'barri',
  districte: 'districte',
  municipi: 'municipi'
};

function parseQuarterDate(raw: string | undefined): {
  periodDate: string;
  year: number;
  quarter: number;
} | null {
  if (!raw) {
    return null;
  }
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  const quarter = Math.floor((month - 1) / 3) + 1;
  return {
    periodDate: `${match[1]}-${match[2]}-${match[3]}`,
    year,
    quarter
  };
}

function seriesKey(type: RentTerritoryType, territoryKey: string): string {
  return `${type}:${territoryKey}`;
}

function periodKey(year: number, quarter: number): string {
  return `${year}-Q${quarter}`;
}

/** Parses quarterly Barri/Districte/Municipi rows from Portal Barcelona Dades statistic CSVs. */
export function parseRentExportCsv(csvText: string, allowZero = false): ParsedRentPoint[] {
  const rows = parseCsv(csvText, ',');
  const points: ParsedRentPoint[] = [];

  for (const row of rows) {
    const timeType = (row['TIME_TYPE'] ?? '').trim().toLowerCase();
    if (timeType !== 'trimestre') {
      continue;
    }
    const rawType = (row['Dim-01:TERRITORI (type)'] ?? '').trim().toLowerCase();
    const type = TERRITORY_TYPE_MAP[rawType];
    if (!type) {
      continue;
    }
    const territory = (row['Dim-01:TERRITORI'] ?? '').trim();
    const territoryKey = normalizeTerritoryName(territory);
    if (!territory || !territoryKey) {
      continue;
    }
    const parsedDate = parseQuarterDate(row['Dim-00:TEMPS']);
    if (!parsedDate) {
      continue;
    }
    const rawValue = (row['VALUE'] ?? '').trim();
    if (!rawValue) {
      continue;
    }
    const value = Number(rawValue);
    if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
      continue;
    }
    const order = Number(row['Dim-01:TERRITORI (order)'] ?? '0');
    points.push({
      territory,
      territoryKey,
      type,
      order: Number.isFinite(order) ? order : 0,
      periodDate: parsedDate.periodDate,
      year: parsedDate.year,
      quarter: parsedDate.quarter,
      value
    });
  }

  return points;
}

function indexByTerritoryAndPeriod(points: ParsedRentPoint[]): Map<string, Map<string, ParsedRentPoint>> {
  const map = new Map<string, Map<string, ParsedRentPoint>>();
  for (const point of points) {
    const sKey = seriesKey(point.type, point.territoryKey);
    let inner = map.get(sKey);
    if (!inner) {
      inner = new Map<string, ParsedRentPoint>();
      map.set(sKey, inner);
    }
    inner.set(periodKey(point.year, point.quarter), point);
  }
  return map;
}

function pickLatestPoint(
  monthlyMap: Map<string, ParsedRentPoint> | undefined,
  perM2Map: Map<string, ParsedRentPoint> | undefined
): ParsedRentPoint | null {
  let latest: ParsedRentPoint | null = null;
  for (const sourceMap of [monthlyMap, perM2Map]) {
    if (!sourceMap) {
      continue;
    }
    for (const point of sourceMap.values()) {
      if (!latest || point.periodDate > latest.periodDate) {
        latest = point;
      }
    }
  }
  return latest;
}

/** Joins the three official Incasòl CSV exports into a compact territory snapshot dataset. */
export function buildRentDatasetFromCsvs(
  monthlyCsv: string,
  perM2Csv: string,
  contractsCsv: string
): RentDataset {
  const monthlyIdx = indexByTerritoryAndPeriod(parseRentExportCsv(monthlyCsv, false));
  const perM2Idx = indexByTerritoryAndPeriod(parseRentExportCsv(perM2Csv, false));
  const contractsIdx = indexByTerritoryAndPeriod(parseRentExportCsv(contractsCsv, true));

  const allSeriesKeys = new Set<string>([...monthlyIdx.keys(), ...perM2Idx.keys()]);
  let city: RentTerritorySnapshot | null = null;
  const districts: RentTerritorySnapshot[] = [];
  const neighborhoods: RentTerritorySnapshot[] = [];
  let latestPeriodDate: string | null = null;

  for (const sKey of allSeriesKeys) {
    const monthlyMap = monthlyIdx.get(sKey);
    const perM2Map = perM2Idx.get(sKey);
    const latest = pickLatestPoint(monthlyMap, perM2Map);
    if (!latest) {
      continue;
    }
    const currPeriod = periodKey(latest.year, latest.quarter);
    const prevPeriod = periodKey(latest.year - 1, latest.quarter);
    const snapshot: RentTerritorySnapshot = {
      territory: latest.territory,
      territoryKey: latest.territoryKey,
      type: latest.type,
      order: latest.order,
      periodDate: latest.periodDate,
      year: latest.year,
      quarter: latest.quarter,
      monthlyEur: monthlyMap?.get(currPeriod)?.value ?? null,
      eurPerM2: perM2Map?.get(currPeriod)?.value ?? null,
      contractsCount: contractsIdx.get(sKey)?.get(currPeriod)?.value ?? null,
      prevYearMonthlyEur: monthlyMap?.get(prevPeriod)?.value ?? null,
      prevYearEurPerM2: perM2Map?.get(prevPeriod)?.value ?? null
    };

    if (!latestPeriodDate || snapshot.periodDate > latestPeriodDate) {
      latestPeriodDate = snapshot.periodDate;
    }
    if (snapshot.type === 'municipi' && snapshot.territoryKey === 'barcelona') {
      city = snapshot;
    } else if (snapshot.type === 'districte') {
      districts.push(snapshot);
    } else if (snapshot.type === 'barri') {
      neighborhoods.push(snapshot);
    }
  }

  if (!city || neighborhoods.length === 0) {
    throw new Error('Empty rent dataset returned by Portal Barcelona Dades');
  }

  districts.sort((a, b) => a.order - b.order);
  neighborhoods.sort((a, b) => a.order - b.order);
  return { latestPeriodDate, city, districts, neighborhoods };
}

/** Downloads and caches official Incasòl rent statistics published via Portal Barcelona Dades. */
export function fetchRentDataset(params: {
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): Promise<DatasetEnvelope<RentDataset>> {
  return loadWithResilientCache({
    cacheKey: 'rent_incasol_v1',
    ttlSec: params.ttlSec,
    cache: params.cache,
    logger: params.logger,
    loader: async () => {
      const creds = await fetchJson<{ clientId?: string }>(
        OFFICIAL_URLS.bcnDadesCredentials,
        params.timeoutMs,
        params.fetchImpl
      );
      const clientId = creds.clientId?.trim();
      if (!clientId) {
        throw new Error('Missing public clientId from Portal Barcelona Dades credentials config');
      }
      const headers = { 'X-IBM-Client-Id': clientId };
      const [monthlyCsv, perM2Csv, contractsCsv] = await Promise.all([
        fetchText(OFFICIAL_URLS.rentMonthlyCsv, params.timeoutMs, params.fetchImpl, headers),
        fetchText(OFFICIAL_URLS.rentPerM2Csv, params.timeoutMs, params.fetchImpl, headers),
        fetchText(OFFICIAL_URLS.rentContractsCsv, params.timeoutMs, params.fetchImpl, headers)
      ]);
      return buildRentDatasetFromCsvs(monthlyCsv, perM2Csv, contractsCsv);
    }
  });
}
