import { isInsideBarcelona } from '../../domain/geo.js';
import type { BicingStation, DatasetEnvelope } from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import { fetchJson, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { loadWithResilientCache } from './cachedDataset.js';
import { OFFICIAL_URLS } from './catalog.js';

interface GbfsStationInfo {
  station_id: string;
  name: string;
  lat: number;
  lon: number;
  capacity?: number;
}

interface GbfsStationStatus {
  station_id: string;
  num_bikes_available: number;
  num_bikes_available_types?: {
    mechanical?: number;
    ebike?: number;
  };
  num_docks_available: number;
  status?: string;
  is_renting?: number;
  last_reported?: number;
}

interface GbfsPayload<T> {
  data?: {
    stations?: T[];
  };
}

interface CityBikesPayload {
  network?: {
    stations?: Array<{
      id: string;
      name: string;
      latitude: number;
      longitude: number;
      free_bikes?: number;
      empty_slots?: number;
      timestamp?: string;
      extra?: {
        normal_bikes?: number;
        ebikes?: number;
        slots?: number;
      };
    }>;
  };
}

export function mergeGbfsStations(
  infos: GbfsStationInfo[],
  statuses: GbfsStationStatus[]
): BicingStation[] {
  const statusById = new Map<string, GbfsStationStatus>();
  for (const st of statuses) {
    statusById.set(String(st.station_id), st);
  }

  const merged: BicingStation[] = [];
  for (const info of infos) {
    if (!isInsideBarcelona(info.lat, info.lon)) {
      continue;
    }
    const status = statusById.get(String(info.station_id));
    if (!status) {
      continue;
    }
    const mechanical = status.num_bikes_available_types?.mechanical ?? 0;
    const ebike = status.num_bikes_available_types?.ebike ?? 0;
    const totalBikes = status.num_bikes_available ?? mechanical + ebike;
    const docks = status.num_docks_available ?? 0;
    const inService = status.status === 'IN_SERVICE' || status.is_renting === 1;

    merged.push({
      id: String(info.station_id),
      name: info.name.trim(),
      lat: info.lat,
      lng: info.lon,
      capacity: info.capacity ?? totalBikes + docks,
      bikesAvailable: totalBikes,
      mechanicalBikes: mechanical,
      ebikes: ebike,
      docksAvailable: docks,
      inService,
      lastReported: status.last_reported
        ? new Date(status.last_reported * 1000).toISOString()
        : null
    });
  }
  return merged;
}

export function parseCityBikesStations(payload: CityBikesPayload): BicingStation[] {
  const raw = payload.network?.stations ?? [];
  const stations: BicingStation[] = [];
  for (const st of raw) {
    if (!isInsideBarcelona(st.latitude, st.longitude)) {
      continue;
    }
    const mechanical = st.extra?.normal_bikes ?? 0;
    const ebikes = st.extra?.ebikes ?? 0;
    const total = st.free_bikes ?? mechanical + ebikes;
    const docks = st.empty_slots ?? 0;
    stations.push({
      id: String(st.id),
      name: st.name.trim(),
      lat: st.latitude,
      lng: st.longitude,
      capacity: st.extra?.slots ?? total + docks,
      bikesAvailable: total,
      mechanicalBikes: mechanical,
      ebikes,
      docksAvailable: docks,
      inService: true,
      lastReported: st.timestamp ?? null
    });
  }
  return stations;
}

export async function fetchBicingDataset(params: {
  cache: DiskCacheStore;
  logger: ErrorLogger;
  ttlSec: number;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): Promise<DatasetEnvelope<BicingStation[]>> {
  return loadWithResilientCache({
    cacheKey: 'bicing_v1',
    ttlSec: params.ttlSec,
    cache: params.cache,
    logger: params.logger,
    loader: async () => {
      try {
        const [infoPayload, statusPayload] = await Promise.all([
          fetchJson<GbfsPayload<GbfsStationInfo>>(
            OFFICIAL_URLS.bicingInfoGbfs,
            params.timeoutMs,
            params.fetchImpl
          ),
          fetchJson<GbfsPayload<GbfsStationStatus>>(
            OFFICIAL_URLS.bicingStatusGbfs,
            params.timeoutMs,
            params.fetchImpl
          )
        ]);
        const infos = infoPayload.data?.stations ?? [];
        const statuses = statusPayload.data?.stations ?? [];
        if (infos.length > 0 && statuses.length > 0) {
          return mergeGbfsStations(infos, statuses);
        }
      } catch (gbfsErr) {
        params.logger.warn('bicing_gbfs_fallback_to_citybikes', {
          reason: gbfsErr instanceof Error ? gbfsErr.message : String(gbfsErr)
        });
      }

      const fallback = await fetchJson<CityBikesPayload>(
        OFFICIAL_URLS.bicingCitybikesFallback,
        params.timeoutMs,
        params.fetchImpl
      );
      return parseCityBikesStations(fallback);
    }
  });
}
