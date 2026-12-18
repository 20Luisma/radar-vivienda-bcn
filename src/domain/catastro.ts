import type { CatastroBuilding, DatasetEnvelope, LayerStatus, RadiografiaResult } from './types.js';

const ITE_AGE_THRESHOLD_YEARS = 45;
const MID_AGE_THRESHOLD_YEARS = 20;

/** Evaluates Catastro building metadata, ITE age threshold (Catalunya) and HUT building share. */
export function evaluateCatastro(
  env: DatasetEnvelope<CatastroBuilding>,
  hutsInBuildingCount: number,
  hutsStatus: LayerStatus,
  referenceYear: number
): RadiografiaResult['catastro'] {
  if (!env.data) {
    return {
      status: env.status,
      cadastralRef: null,
      address: null,
      distanceMeters: null,
      yearBuilt: null,
      buildingAgeYears: null,
      iteRequired: false,
      builtAreaM2: null,
      avgResidentialAreaM2: null,
      primaryUse: null,
      totalUnits: 0,
      residentialUnits: 0,
      commercialUnits: 0,
      hutsSharePct: null,
      ageBand: 'unavailable',
      sedeUrl: null
    };
  }

  const building = env.data;
  const buildingAgeYears =
    building.yearBuilt !== null ? Math.max(0, referenceYear - building.yearBuilt) : null;
  const iteRequired = buildingAgeYears !== null && buildingAgeYears >= ITE_AGE_THRESHOLD_YEARS;

  let ageBand: 'new' | 'mid' | 'ite_required' | 'unavailable' = 'unavailable';
  if (buildingAgeYears !== null) {
    if (buildingAgeYears >= ITE_AGE_THRESHOLD_YEARS) {
      ageBand = 'ite_required';
    } else if (buildingAgeYears >= MID_AGE_THRESHOLD_YEARS) {
      ageBand = 'mid';
    } else {
      ageBand = 'new';
    }
  }

  const hutsSharePct =
    building.residentialUnits > 0 && hutsStatus !== 'unavailable'
      ? Math.min(100, Math.round((hutsInBuildingCount / building.residentialUnits) * 100))
      : null;

  return {
    status: env.status,
    cadastralRef: building.cadastralRef,
    address: building.address,
    distanceMeters: building.distanceMeters,
    yearBuilt: building.yearBuilt,
    buildingAgeYears,
    iteRequired,
    builtAreaM2: building.builtAreaM2,
    avgResidentialAreaM2: building.avgResidentialAreaM2,
    primaryUse: building.primaryUse,
    totalUnits: building.totalUnits,
    residentialUnits: building.residentialUnits,
    commercialUnits: building.commercialUnits,
    hutsSharePct,
    ageBand,
    sedeUrl: building.sedeUrl
  };
}
