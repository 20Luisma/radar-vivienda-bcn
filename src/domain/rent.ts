import { haversineMeters } from './geo.js';
import type {
  Coordinates,
  DatasetEnvelope,
  HutRecord,
  LayerStatus,
  ObraRecord,
  TerraceRecord
} from './types.js';

export type RentTerritoryType = 'barri' | 'districte' | 'municipi';

export interface RentTerritorySnapshot {
  territory: string;
  territoryKey: string;
  type: RentTerritoryType;
  order: number;
  periodDate: string;
  year: number;
  quarter: number;
  monthlyEur: number | null;
  eurPerM2: number | null;
  contractsCount: number | null;
  prevYearMonthlyEur: number | null;
  prevYearEurPerM2: number | null;
}

export interface RentDataset {
  latestPeriodDate: string | null;
  city: RentTerritorySnapshot | null;
  districts: RentTerritorySnapshot[];
  neighborhoods: RentTerritorySnapshot[];
}

export type RentScope = 'neighborhood' | 'district' | 'city' | 'unavailable';

export type RentPriceBand = 'below_city' | 'near_city' | 'above_city' | 'unavailable';

export interface RentEvaluation {
  status: LayerStatus;
  scope: RentScope;
  territoryName: string | null;
  districtName: string | null;
  periodDate: string | null;
  year: number | null;
  quarter: number | null;
  monthlyEur: number | null;
  eurPerM2: number | null;
  contractsCount: number | null;
  yoyMonthlyPct: number | null;
  yoyEurPerM2Pct: number | null;
  cityAverageMonthlyEur: number | null;
  cityAverageEurPerM2: number | null;
  cityPeriodDate: string | null;
  vsCityPct: number | null;
  priceBand: RentPriceBand;
  datasetUrl: string;
}

function roundTwo(value: number | null): number | null {
  return value !== null && Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function pctChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous <= 0) {
    return null;
  }
  return roundOne(((current - previous) / previous) * 100);
}

/** Normalizes Barcelona neighborhood and district names across municipal and Incasòl datasets. */
export function normalizeTerritoryName(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s*-\s*aei\b.*$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Finds the closest neighborhood/district label across loaded georeferenced Open Data layers. */
export function resolveNearestNeighborhood(
  point: Coordinates,
  sources: {
    huts: HutRecord[] | null;
    obras: ObraRecord[] | null;
    terraces: TerraceRecord[] | null;
  }
): { neighborhood: string | null; district: string | null } {
  let bestDist = Infinity;
  let best: { neighborhood: string | null; district: string | null } = {
    neighborhood: null,
    district: null
  };

  const inspect = (
    items: ReadonlyArray<{ lat: number; lng: number; neighborhood: string; district: string }> | null
  ) => {
    if (!items) {
      return;
    }
    for (const item of items) {
      const neighborhood = item.neighborhood.trim();
      if (!neighborhood) {
        continue;
      }
      const dist = haversineMeters(point, { lat: item.lat, lng: item.lng });
      if (dist < bestDist) {
        bestDist = dist;
        best = {
          neighborhood,
          district: item.district.trim() || null
        };
      }
    }
  };

  inspect(sources.huts);
  inspect(sources.terraces);
  inspect(sources.obras);
  return best;
}

function hasPrice(snapshot: RentTerritorySnapshot): boolean {
  return snapshot.monthlyEur !== null || snapshot.eurPerM2 !== null;
}

function findMatchingSnapshot(
  list: RentTerritorySnapshot[],
  rawName: string | null
): RentTerritorySnapshot | null {
  const key = normalizeTerritoryName(rawName);
  if (!key) {
    return null;
  }
  const exact = list.find((item) => item.territoryKey === key && hasPrice(item));
  if (exact) {
    return exact;
  }
  return (
    list.find(
      (item) =>
        hasPrice(item) &&
        (item.territoryKey.startsWith(`${key} `) || key.startsWith(`${item.territoryKey} `))
    ) ?? null
  );
}

function classifyPriceBand(scope: RentScope, vsCityPct: number | null): RentPriceBand {
  if (scope === 'unavailable') {
    return 'unavailable';
  }
  if (scope === 'city') {
    return 'near_city';
  }
  if (vsCityPct === null) {
    return 'unavailable';
  }
  if (vsCityPct <= -5) {
    return 'below_city';
  }
  if (vsCityPct >= 10) {
    return 'above_city';
  }
  return 'near_city';
}

function buildUnavailableRent(status: LayerStatus, datasetUrl: string): RentEvaluation {
  return {
    status,
    scope: 'unavailable',
    territoryName: null,
    districtName: null,
    periodDate: null,
    year: null,
    quarter: null,
    monthlyEur: null,
    eurPerM2: null,
    contractsCount: null,
    yoyMonthlyPct: null,
    yoyEurPerM2Pct: null,
    cityAverageMonthlyEur: null,
    cityAverageEurPerM2: null,
    cityPeriodDate: null,
    vsCityPct: null,
    priceBand: 'unavailable',
    datasetUrl
  };
}

/** Evaluates official Incasòl rent reference prices with neighborhood -> district -> city fallback. */
export function evaluateRentPrice(
  env: DatasetEnvelope<RentDataset>,
  target: { neighborhood: string | null; district: string | null },
  datasetUrl: string
): RentEvaluation {
  if (!env.data) {
    return buildUnavailableRent(env.status, datasetUrl);
  }

  const neighborhoodMatch = findMatchingSnapshot(env.data.neighborhoods, target.neighborhood);
  const districtMatch = neighborhoodMatch
    ? null
    : findMatchingSnapshot(env.data.districts, target.district);
  const city = env.data.city && hasPrice(env.data.city) ? env.data.city : null;

  let scope: RentScope = 'unavailable';
  let chosen: RentTerritorySnapshot | null = null;
  if (neighborhoodMatch) {
    scope = 'neighborhood';
    chosen = neighborhoodMatch;
  } else if (districtMatch) {
    scope = 'district';
    chosen = districtMatch;
  } else if (city) {
    scope = 'city';
    chosen = city;
  }

  if (!chosen) {
    return buildUnavailableRent(env.status, datasetUrl);
  }

  const vsCityPct = scope === 'city' ? null : pctChange(chosen.monthlyEur, city?.monthlyEur ?? null);
  return {
    status: env.status,
    scope,
    territoryName: chosen.territory,
    districtName: target.district,
    periodDate: chosen.periodDate,
    year: chosen.year,
    quarter: chosen.quarter,
    monthlyEur: roundTwo(chosen.monthlyEur),
    eurPerM2: roundTwo(chosen.eurPerM2),
    contractsCount: chosen.contractsCount !== null ? Math.round(chosen.contractsCount) : null,
    yoyMonthlyPct: pctChange(chosen.monthlyEur, chosen.prevYearMonthlyEur),
    yoyEurPerM2Pct: pctChange(chosen.eurPerM2, chosen.prevYearEurPerM2),
    cityAverageMonthlyEur: roundTwo(city?.monthlyEur ?? null),
    cityAverageEurPerM2: roundTwo(city?.eurPerM2 ?? null),
    cityPeriodDate: city?.periodDate ?? null,
    vsCityPct,
    priceBand: classifyPriceBand(scope, vsCityPct),
    datasetUrl
  };
}
