import { evaluateCatastro } from './catastro.js';
import { evaluateEnergyCertificates } from './energy.js';
import { evaluateRentPrice, resolveNearestNeighborhood, type RentDataset } from './rent.js';
import { evaluateEssentialServices } from './services.js';
import {
  evaluateAirQuality,
  evaluateBicing,
  evaluateHuts,
  evaluateNoiseAndTerraces,
  evaluateObras
} from './radiografiaLayers.js';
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
  RadiografiaResult,
  SourceAttribution,
  TrafficLight
} from './types.js';

export interface RadiografiaInput {
  point: Coordinates;
  generatedAt: string;
  huts: DatasetEnvelope<HutRecord[]>;
  obras: DatasetEnvelope<ObraRecord[]>;
  airQuality: DatasetEnvelope<AirQualityDataset>;
  bicing: DatasetEnvelope<BicingStation[]>;
  noiseTerraces: DatasetEnvelope<NoiseTerracesDataset>;
  catastro: DatasetEnvelope<CatastroBuilding>;
  energy: DatasetEnvelope<EnergyCertificateRecord[]>;
  rent: DatasetEnvelope<RentDataset>;
  services: DatasetEnvelope<EssentialServicesDataset>;
  sourceMeta: Record<
    | 'huts'
    | 'obras'
    | 'airQuality'
    | 'bicing'
    | 'noiseTerraces'
    | 'catastro'
    | 'services'
    | 'energy'
    | 'rent',
    {
      publisher: string;
      datasetUrl: string;
      extraDatasets?: readonly { key: string; url: string }[];
    }
  >;
}

function buildSummary(result: Omit<RadiografiaResult, 'summary'>): RadiografiaResult['summary'] {
  const hutsMap: Record<typeof result.huts.pressureLevel, TrafficLight> = {
    low: 'green',
    moderate: 'amber',
    high: 'red',
    very_high: 'red',
    unavailable: 'neutral'
  };
  const obrasMap: Record<typeof result.obras.level, TrafficLight> = {
    none: 'green',
    low: 'amber',
    high: 'red',
    unavailable: 'neutral'
  };
  const airMap: Record<typeof result.airQuality.level, TrafficLight> = {
    good: 'green',
    moderate: 'amber',
    poor: 'red',
    unavailable: 'neutral'
  };
  const bicingMap: Record<typeof result.bicing.availabilityLevel, TrafficLight> = {
    high: 'green',
    moderate: 'amber',
    low: 'amber',
    none: 'red',
    unavailable: 'neutral'
  };
  const noiseMap: Record<typeof result.noise.noiseLevel, TrafficLight> = {
    quiet: 'green',
    moderate: 'amber',
    noisy: 'red',
    very_noisy: 'red',
    unavailable: 'neutral'
  };

  return {
    huts: hutsMap[result.huts.pressureLevel],
    obras: obrasMap[result.obras.level],
    airQuality: airMap[result.airQuality.level],
    bicing: bicingMap[result.bicing.availabilityLevel],
    noise: noiseMap[result.noise.noiseLevel]
  };
}

function buildSourceAttribution(
  key: SourceAttribution['key'],
  env: DatasetEnvelope<unknown>,
  meta: {
    publisher: string;
    datasetUrl: string;
    extraDatasets?: readonly { key: string; url: string }[];
  }
): SourceAttribution {
  const base: SourceAttribution = {
    key,
    status: env.status,
    fetchedAt: env.fetchedAt,
    publisher: meta.publisher,
    datasetUrl: meta.datasetUrl
  };
  if (meta.extraDatasets) {
    base.extraDatasets = meta.extraDatasets;
  }
  if (env.error !== undefined) {
    base.error = env.error;
  }
  return base;
}

/** Aggregates all official Barcelona datasets into a single street-level radiografia. */
export function computeRadiografia(input: RadiografiaInput): RadiografiaResult {
  const targetBuildingAddress = input.catastro.data?.address ?? null;
  const huts = evaluateHuts(input.point, input.huts, targetBuildingAddress);
  const referenceYear = Number(input.generatedAt.slice(0, 4)) || new Date().getUTCFullYear();
  const catastro = evaluateCatastro(
    input.catastro,
    huts.inBuildingCount,
    huts.status,
    referenceYear
  );
  const nearestTerritory = resolveNearestNeighborhood(input.point, {
    huts: input.huts.data,
    obras: input.obras.data,
    terraces: input.noiseTerraces.data?.terraces ?? null
  });
  const targetTerritory = {
    neighborhood: nearestTerritory.neighborhood ?? huts.neighborhoodName,
    district: nearestTerritory.district ?? huts.districtName
  };
  const partial: Omit<RadiografiaResult, 'summary'> = {
    query: input.point,
    generatedAt: input.generatedAt,
    huts,
    obras: evaluateObras(input.point, input.obras),
    airQuality: evaluateAirQuality(input.point, input.airQuality),
    bicing: evaluateBicing(input.point, input.bicing),
    noise: evaluateNoiseAndTerraces(input.point, input.noiseTerraces),
    catastro,
    energy: evaluateEnergyCertificates(
      input.energy,
      catastro.cadastralRef,
      input.generatedAt,
      input.sourceMeta.energy.datasetUrl
    ),
    rent: evaluateRentPrice(input.rent, targetTerritory, input.sourceMeta.rent.datasetUrl),
    services: evaluateEssentialServices(input.point, input.services),
    sources: [
      buildSourceAttribution('huts', input.huts, input.sourceMeta.huts),
      buildSourceAttribution('obras', input.obras, input.sourceMeta.obras),
      buildSourceAttribution('airQuality', input.airQuality, input.sourceMeta.airQuality),
      buildSourceAttribution('bicing', input.bicing, input.sourceMeta.bicing),
      buildSourceAttribution('noiseTerraces', input.noiseTerraces, input.sourceMeta.noiseTerraces),
      buildSourceAttribution('catastro', input.catastro, input.sourceMeta.catastro),
      buildSourceAttribution('energy', input.energy, input.sourceMeta.energy),
      buildSourceAttribution('rent', input.rent, input.sourceMeta.rent),
      buildSourceAttribution('services', input.services, input.sourceMeta.services)
    ]
  };

  return {
    ...partial,
    summary: buildSummary(partial)
  };
}
