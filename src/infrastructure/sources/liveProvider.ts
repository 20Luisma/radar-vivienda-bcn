import type {
  AirQualityDataset,
  BicingStation,
  CatastroBuilding,
  Coordinates,
  DatasetEnvelope,
  EnergyCertificateRecord,
  EssentialServicesDataset,
  HutRecord,
  NoiseTerracesDataset,
  ObraRecord,
  RentDataset,
  SearchSuggestion
} from '../../domain/types.js';
import type { DiskCacheStore } from '../cache.js';
import type { AppConfig } from '../config.js';
import type { FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { fetchAirQualityDataset } from './airQualityClient.js';
import { fetchBicingDataset } from './bicingClient.js';
import { fetchCatastroBuilding } from './catastroClient.js';
import { fetchEnergyCertificates } from './energyClient.js';
import { searchBarcelonaAddresses } from './geocoderClient.js';
import { fetchHutsDataset } from './hutsClient.js';
import { fetchNoiseTerracesDataset } from './noiseTerracesClient.js';
import { fetchObrasDataset } from './obrasClient.js';
import { fetchRentDataset } from './rentClient.js';
import { fetchEssentialServicesDataset } from './servicesClient.js';

export interface DataProvider {
  getHuts(): Promise<DatasetEnvelope<HutRecord[]>>;
  getObras(): Promise<DatasetEnvelope<ObraRecord[]>>;
  getAirQuality(): Promise<DatasetEnvelope<AirQualityDataset>>;
  getBicing(): Promise<DatasetEnvelope<BicingStation[]>>;
  getNoiseTerraces(): Promise<DatasetEnvelope<NoiseTerracesDataset>>;
  getCatastro(point: Coordinates): Promise<DatasetEnvelope<CatastroBuilding>>;
  getEnergyCertificates(cadastralRef: string | null): Promise<DatasetEnvelope<EnergyCertificateRecord[]>>;
  getRent(): Promise<DatasetEnvelope<RentDataset>>;
  getServices(): Promise<DatasetEnvelope<EssentialServicesDataset>>;
  searchAddress(query: string): Promise<SearchSuggestion[]>;
}

const WEEK_TTL_SEC = 7 * 24 * 60 * 60;
const MONTH_TTL_SEC = 30 * 24 * 60 * 60;

/** Live Open Data BCN + Bicing + ICGC provider backed by resilient disk caching. */
export class LiveDataProvider implements DataProvider {
  constructor(
    private readonly config: AppConfig,
    private readonly cache: DiskCacheStore,
    private readonly logger: ErrorLogger,
    private readonly fetchImpl?: FetchImpl
  ) {}

  getHuts(): Promise<DatasetEnvelope<HutRecord[]>> {
    return fetchHutsDataset({
      cache: this.cache,
      logger: this.logger,
      ttlSec: this.config.cacheTtlDailySec,
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getObras(): Promise<DatasetEnvelope<ObraRecord[]>> {
    return fetchObrasDataset({
      cache: this.cache,
      logger: this.logger,
      ttlSec: Math.max(this.config.cacheTtlRealtimeSec, 3600),
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getAirQuality(): Promise<DatasetEnvelope<AirQualityDataset>> {
    return fetchAirQualityDataset({
      cache: this.cache,
      logger: this.logger,
      ttlSec: Math.max(this.config.cacheTtlRealtimeSec, 900),
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getBicing(): Promise<DatasetEnvelope<BicingStation[]>> {
    return fetchBicingDataset({
      cache: this.cache,
      logger: this.logger,
      ttlSec: this.config.cacheTtlRealtimeSec,
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getNoiseTerraces(): Promise<DatasetEnvelope<NoiseTerracesDataset>> {
    return fetchNoiseTerracesDataset({
      cache: this.cache,
      logger: this.logger,
      ttlTerracesSec: this.config.cacheTtlDailySec,
      ttlNoiseSec: WEEK_TTL_SEC,
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getCatastro(point: Coordinates): Promise<DatasetEnvelope<CatastroBuilding>> {
    return fetchCatastroBuilding({
      point,
      cache: this.cache,
      logger: this.logger,
      ttlSec: MONTH_TTL_SEC,
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getEnergyCertificates(cadastralRef: string | null): Promise<DatasetEnvelope<EnergyCertificateRecord[]>> {
    return fetchEnergyCertificates({
      cadastralRef,
      cache: this.cache,
      logger: this.logger,
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getRent(): Promise<DatasetEnvelope<RentDataset>> {
    return fetchRentDataset({
      cache: this.cache,
      logger: this.logger,
      ttlSec: WEEK_TTL_SEC,
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  getServices(): Promise<DatasetEnvelope<EssentialServicesDataset>> {
    return fetchEssentialServicesDataset({
      cache: this.cache,
      logger: this.logger,
      ttlSec: WEEK_TTL_SEC,
      timeoutMs: this.config.fetchTimeoutMs,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }

  searchAddress(query: string): Promise<SearchSuggestion[]> {
    return searchBarcelonaAddresses({
      query,
      timeoutMs: this.config.fetchTimeoutMs,
      logger: this.logger,
      ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {})
    });
  }
}
