import { computeRadiografia } from '../domain/radiografia.js';
import type {
  Coordinates,
  DatasetEnvelope,
  RadiografiaResult,
  SearchSuggestion
} from '../domain/types.js';
import type { ErrorLogger } from '../infrastructure/logger.js';
import { SOURCE_META } from '../infrastructure/sources/catalog.js';
import type { DataProvider } from '../infrastructure/sources/liveProvider.js';

function settleToEnvelope<T>(
  settled: PromiseSettledResult<DatasetEnvelope<T>>,
  key: string,
  logger: ErrorLogger
): DatasetEnvelope<T> {
  if (settled.status === 'fulfilled') {
    return settled.value;
  }
  logger.error(`provider_rejected:${key}`, settled.reason, { key });
  return {
    status: 'unavailable',
    fetchedAt: null,
    data: null,
    error: settled.reason instanceof Error ? settled.reason.message : String(settled.reason)
  };
}

/** Coordinates parallel retrieval across official Barcelona datasets and builds the report. */
export class RadiografiaService {
  constructor(
    private readonly provider: DataProvider,
    private readonly logger: ErrorLogger
  ) {}

  async getRadiografia(point: Coordinates): Promise<RadiografiaResult> {
    const catastroPromise = this.provider.getCatastro(point);
    const energyPromise = catastroPromise.then(
      (cat) => this.provider.getEnergyCertificates(cat.data?.cadastralRef ?? null),
      () => this.provider.getEnergyCertificates(null)
    );

    const [
      hutsRes,
      obrasRes,
      airRes,
      bicingRes,
      noiseRes,
      catastroRes,
      energyRes,
      rentRes,
      servicesRes
    ] = await Promise.allSettled([
      this.provider.getHuts(),
      this.provider.getObras(),
      this.provider.getAirQuality(),
      this.provider.getBicing(),
      this.provider.getNoiseTerraces(),
      catastroPromise,
      energyPromise,
      this.provider.getRent(),
      this.provider.getServices()
    ]);

    return computeRadiografia({
      point,
      generatedAt: new Date().toISOString(),
      huts: settleToEnvelope(hutsRes, 'huts', this.logger),
      obras: settleToEnvelope(obrasRes, 'obras', this.logger),
      airQuality: settleToEnvelope(airRes, 'airQuality', this.logger),
      bicing: settleToEnvelope(bicingRes, 'bicing', this.logger),
      noiseTerraces: settleToEnvelope(noiseRes, 'noiseTerraces', this.logger),
      catastro: settleToEnvelope(catastroRes, 'catastro', this.logger),
      energy: settleToEnvelope(energyRes, 'energy', this.logger),
      rent: settleToEnvelope(rentRes, 'rent', this.logger),
      services: settleToEnvelope(servicesRes, 'services', this.logger),
      sourceMeta: SOURCE_META
    });
  }

  async searchAddress(query: string): Promise<SearchSuggestion[]> {
    const clean = query.trim().slice(0, 120);
    if (clean.length < 2) {
      return [];
    }
    return this.provider.searchAddress(clean);
  }
}
