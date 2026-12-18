import type { CatastroBuilding } from '../../domain/types.js';
import {
  type CatastroParcelMatch,
  buildCatastroSedeUrl,
  parseCatastroNearestParcel,
  toArray
} from './catastroParcelParser.js';

export { type CatastroParcelMatch, parseCatastroNearestParcel };

interface RawUnitInfo {
  debi?: { luso?: string; sfc?: string | number; ant?: string | number };
}

interface RawConstruction {
  lcd?: string;
}

interface RawDnprcPayload {
  consulta_dnprcResult?: {
    control?: { cuerr?: number };
    lrcdnp?: { rcdnp?: RawUnitInfo[] | RawUnitInfo };
    bico?: {
      bi?: RawUnitInfo;
      lcons?: RawConstruction[] | RawConstruction;
    };
  };
}

function parseYear(raw: string | number | undefined): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1700 && num <= 2100 ? num : null;
}

function parseArea(raw: string | number | undefined): number | null {
  const num = Number(String(raw ?? '').replace(',', '.'));
  return Number.isFinite(num) && num > 0 ? num : null;
}

function pickPrimaryUse(useCounts: Map<string, number>): string | null {
  let winner: string | null = null;
  let maxCount = 0;
  for (const [useName, count] of useCounts.entries()) {
    if (count > maxCount || (count === maxCount && /residencial/i.test(useName))) {
      winner = useName;
      maxCount = count;
    }
  }
  return winner;
}

function parseHorizontalDivision(units: RawUnitInfo[], parcel: CatastroParcelMatch): CatastroBuilding {
  const useCounts = new Map<string, number>();
  let res = 0;
  let com = 0;
  let area = 0;
  let resArea = 0;
  let resAreaCount = 0;
  let minYear: number | null = null;

  for (const unit of units) {
    const debi = unit.debi ?? {};
    const useRaw = String(debi.luso ?? '').trim();
    const unitArea = parseArea(debi.sfc);
    const year = parseYear(debi.ant);
    if (useRaw) useCounts.set(useRaw, (useCounts.get(useRaw) ?? 0) + 1);
    if (unitArea !== null) area += unitArea;
    if (year !== null && (minYear === null || year < minYear)) minYear = year;
    if (/residencial/i.test(useRaw)) {
      res += 1;
      if (unitArea !== null) {
        resArea += unitArea;
        resAreaCount += 1;
      }
    } else if (/comercial|oficina|hosteler|ocio/i.test(useRaw)) {
      com += 1;
    }
  }

  return {
    cadastralRef: parcel.cadastralRef,
    address: parcel.address,
    distanceMeters: parcel.distanceMeters,
    yearBuilt: minYear,
    builtAreaM2: area > 0 ? Math.round(area) : null,
    avgResidentialAreaM2: resAreaCount > 0 ? Math.round(resArea / resAreaCount) : null,
    primaryUse: pickPrimaryUse(useCounts),
    totalUnits: units.length,
    residentialUnits: res,
    commercialUnits: com,
    sedeUrl: buildCatastroSedeUrl(parcel.pc1, parcel.pc2)
  };
}

function parseSingleParcel(
  bico: NonNullable<NonNullable<RawDnprcPayload['consulta_dnprcResult']>['bico']>,
  parcel: CatastroParcelMatch
): CatastroBuilding {
  const debi = bico.bi?.debi ?? {};
  const primaryUse = String(debi.luso ?? '').trim() || null;
  const builtArea = parseArea(debi.sfc);
  const constructions = toArray(bico.lcons);
  let res = constructions.filter((c) => /vivienda/i.test(String(c.lcd ?? ''))).length;
  const com = constructions.filter((c) => /comercio|oficina/i.test(String(c.lcd ?? ''))).length;
  if (res === 0 && primaryUse && /residencial/i.test(primaryUse)) res = 1;

  return {
    cadastralRef: parcel.cadastralRef,
    address: parcel.address,
    distanceMeters: parcel.distanceMeters,
    yearBuilt: parseYear(debi.ant),
    builtAreaM2: builtArea !== null ? Math.round(builtArea) : null,
    avgResidentialAreaM2: res === 1 && builtArea !== null ? Math.round(builtArea) : null,
    primaryUse,
    totalUnits: 1,
    residentialUnits: res,
    commercialUnits: com,
    sedeUrl: buildCatastroSedeUrl(parcel.pc1, parcel.pc2)
  };
}

/** Parses DNPRC JSON supporting both horizontal-division buildings and single parcels. */
export function parseCatastroBuildingDetail(
  payload: unknown,
  parcel: CatastroParcelMatch
): CatastroBuilding | null {
  const root = (payload as RawDnprcPayload | null)?.consulta_dnprcResult;
  if (!root || (root.control?.cuerr ?? 0) > 0) {
    return null;
  }
  const units = toArray(root.lrcdnp?.rcdnp);
  if (units.length > 0) {
    return parseHorizontalDivision(units, parcel);
  }
  return root.bico ? parseSingleParcel(root.bico, parcel) : null;
}
