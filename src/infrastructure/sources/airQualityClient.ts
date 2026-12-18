import { parseCsv } from '../../domain/csv.js';
import { isInsideBarcelona } from '../../domain/geo.js';
import type {
  AirPollutantReading,
  AirQualityDataset,
  AirQualityStationSnapshot,
  AirStation,
  DatasetEnvelope
} from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { fetchText, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { loadWithResilientCache } from './cachedDataset.js';
import { OFFICIAL_URLS } from './catalog.js';

const POLLUTANT_META: Record<number, { key: 'no2' | 'pm25' | 'pm10' | 'o3'; label: string }> = {
  8: { key: 'no2', label: 'NO₂' },
  9: { key: 'pm25', label: 'PM₂.₅' },
  10: { key: 'pm10', label: 'PM₁₀' },
  14: { key: 'o3', label: 'O₃' }
};

function parseStationsCsv(csvText: string): Map<number, AirStation> {
  const rows = parseCsv(csvText, ',');
  const stations = new Map<number, AirStation>();

  for (const row of rows) {
    const id = Number(row.Estacio);
    const lat = Number(row.Latitud);
    const lng = Number(row.Longitud);
    if (!Number.isFinite(id) || id <= 0 || !isInsideBarcelona(lat, lng)) {
      continue;
    }
    if (!stations.has(id)) {
      stations.set(id, {
        id,
        name: (row.nom_cabina ?? `Estació ${id}`).trim(),
        address: (row.ubicacio ?? '').trim(),
        neighborhood: (row.Nom_barri ?? '').trim(),
        district: (row.Nom_districte ?? '').trim(),
        lat,
        lng
      });
    }
  }
  return stations;
}

function extractLatestValidHour(row: Record<string, string>): { hour: number; value: number } | null {
  for (let h = 24; h >= 1; h -= 1) {
    const padded = String(h).padStart(2, '0');
    const flag = (row[`V${padded}`] ?? '').trim().toUpperCase();
    const rawVal = row[`H${padded}`];
    if (flag !== 'V' || rawVal === undefined || rawVal === '') {
      continue;
    }
    const val = Number(rawVal);
    if (Number.isFinite(val) && val >= 0) {
      return { hour: h, value: val };
    }
  }
  return null;
}

export function parseAirQualityCsvs(stationsCsv: string, detailCsv: string): AirQualityDataset {
  const stationMap = parseStationsCsv(stationsCsv);
  const detailRows = parseCsv(detailCsv, ',');
  const latestMap = new Map<string, { sortKey: number; reading: AirPollutantReading }>();

  for (const row of detailRows) {
    const stationId = Number(row.ESTACIO);
    const code = Number(row.CODI_CONTAMINANT);
    const meta = POLLUTANT_META[code];
    if (!meta || !stationMap.has(stationId)) {
      continue;
    }
    const year = Number(row.ANY);
    const month = Number(row.MES);
    const day = Number(row.DIA);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
      continue;
    }
    const latest = extractLatestValidHour(row);
    if (!latest) {
      continue;
    }

    const sortKey = year * 1_000_000 + month * 10_000 + day * 100 + latest.hour;
    const composite = `${stationId}:${meta.key}`;
    const prev = latestMap.get(composite);
    if (prev && prev.sortKey >= sortKey) {
      continue;
    }

    const measuredAt = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(latest.hour).padStart(2, '0')}:00`;
    latestMap.set(composite, {
      sortKey,
      reading: {
        code,
        label: meta.label,
        value: latest.value,
        unit: 'µg/m³',
        measuredAt
      }
    });
  }

  const stations: AirQualityStationSnapshot[] = [];
  for (const station of stationMap.values()) {
    stations.push({
      station,
      readings: {
        no2: latestMap.get(`${station.id}:no2`)?.reading ?? null,
        pm10: latestMap.get(`${station.id}:pm10`)?.reading ?? null,
        pm25: latestMap.get(`${station.id}:pm25`)?.reading ?? null,
        o3: latestMap.get(`${station.id}:o3`)?.reading ?? null
      }
    });
  }

  return { stations };
}

export async function fetchAirQualityDataset(params: {
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): Promise<DatasetEnvelope<AirQualityDataset>> {
  return loadWithResilientCache({
    cacheKey: 'air_quality_v1',
    ttlSec: params.ttlSec,
    cache: params.cache,
    logger: params.logger,
    loader: async () => {
      const [stationsCsv, detailCsv] = await Promise.all([
        fetchText(OFFICIAL_URLS.airStationsCsv, params.timeoutMs, params.fetchImpl),
        fetchText(OFFICIAL_URLS.airDetailCsv, params.timeoutMs, params.fetchImpl)
      ]);
      return parseAirQualityCsvs(stationsCsv, detailCsv);
    }
  });
}
