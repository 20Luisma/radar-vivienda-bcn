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
  Coordinates,
  DatasetEnvelope,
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
  sourceMeta: Record<
    'huts' | 'obras' | 'airQuality' | 'bicing' | 'noiseTerraces',
    { publisher: string; datasetUrl: string }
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
  meta: { publisher: string; datasetUrl: string }
): SourceAttribution {
  const base: SourceAttribution = {
    key,
    status: env.status,
    fetchedAt: env.fetchedAt,
    publisher: meta.publisher,
    datasetUrl: meta.datasetUrl
  };
  if (env.error !== undefined) {
    base.error = env.error;
  }
  return base;
}

/** Aggregates all official Barcelona datasets into a single street-level radiografia. */
export function computeRadiografia(input: RadiografiaInput): RadiografiaResult {
  const partial: Omit<RadiografiaResult, 'summary'> = {
    query: input.point,
    generatedAt: input.generatedAt,
    huts: evaluateHuts(input.point, input.huts),
    obras: evaluateObras(input.point, input.obras),
    airQuality: evaluateAirQuality(input.point, input.airQuality),
    bicing: evaluateBicing(input.point, input.bicing),
    noise: evaluateNoiseAndTerraces(input.point, input.noiseTerraces),
    sources: [
      buildSourceAttribution('huts', input.huts, input.sourceMeta.huts),
      buildSourceAttribution('obras', input.obras, input.sourceMeta.obras),
      buildSourceAttribution('airQuality', input.airQuality, input.sourceMeta.airQuality),
      buildSourceAttribution('bicing', input.bicing, input.sourceMeta.bicing),
      buildSourceAttribution('noiseTerraces', input.noiseTerraces, input.sourceMeta.noiseTerraces)
    ]
  };

  return {
    ...partial,
    summary: buildSummary(partial)
  };
}
