import type {
  DatasetEnvelope,
  EnergyCertificateRecord,
  EnergyRating,
  EnergyValidityStatus,
  RadiografiaResult
} from './types.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;
const RATING_ORDER: readonly EnergyRating[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

function buildRatingDistribution(
  records: EnergyCertificateRecord[]
): Partial<Record<EnergyRating, number>> {
  const counts = new Map<EnergyRating, number>();
  for (const record of records) {
    const rating = record.consumptionRating ?? record.emissionsRating;
    if (!rating) {
      continue;
    }
    counts.set(rating, (counts.get(rating) ?? 0) + 1);
  }
  const distribution: Partial<Record<EnergyRating, number>> = {};
  for (const letter of RATING_ORDER) {
    const count = counts.get(letter);
    if (count && count > 0) {
      distribution[letter] = count;
    }
  }
  return distribution;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function meanRounded(values: (number | null)[]): number | null {
  let sum = 0;
  let count = 0;
  for (const v of values) {
    if (v !== null && Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
  }
  return count > 0 ? round1(sum / count) : null;
}

/** Picks the most frequent rating; ties resolve to the first seen (latest record first). */
function modeRating(records: EnergyCertificateRecord[], field: 'consumptionRating' | 'emissionsRating'): EnergyRating | null {
  const counts = new Map<EnergyRating, number>();
  let winner: EnergyRating | null = null;
  let bestCount = 0;
  for (const record of records) {
    const rating = record[field];
    if (!rating) {
      continue;
    }
    const next = (counts.get(rating) ?? 0) + 1;
    counts.set(rating, next);
    if (next > bestCount) {
      bestCount = next;
      winner = rating;
    }
  }
  return winner;
}

function sortByDateDesc(records: EnergyCertificateRecord[]): EnergyCertificateRecord[] {
  return [...records].sort((a, b) => {
    const da = a.registeredDate ?? '';
    const db = b.registeredDate ?? '';
    if (da === db) {
      return 0;
    }
    return db.localeCompare(da);
  });
}

function addYearsIso(dateIso: string, years: number): string | null {
  const match = ISO_DATE_RE.exec(dateIso);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const targetYear = year + years;
  const maxDay = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDay);
  const mm = String(month).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

/**
 * Computes legal validity under Spain's RD 390/2021:
 * - 5 years if consumption or emissions rating is G
 * - 10 years for ratings A–F
 */
export function computeValidityStatus(
  certDateIso: string | null,
  consumptionRating: EnergyRating | null,
  emissionsRating: EnergyRating | null,
  referenceDateIso: string
): { validityStatus: EnergyValidityStatus; expiresDate: string | null } {
  if (!certDateIso || (!consumptionRating && !emissionsRating)) {
    return { validityStatus: 'unknown', expiresDate: null };
  }
  const validityYears = consumptionRating === 'G' || emissionsRating === 'G' ? 5 : 10;
  const expiresDate = addYearsIso(certDateIso, validityYears);
  const refMatch = ISO_DATE_RE.exec(referenceDateIso);
  if (!expiresDate || !refMatch) {
    return { validityStatus: 'unknown', expiresDate: null };
  }
  const refDay = refMatch[0];
  return {
    validityStatus: expiresDate >= refDay ? 'valid' : 'expired',
    expiresDate
  };
}

function emptyEnergy(
  status: RadiografiaResult['energy']['status'],
  scope: 'not_found' | 'unavailable',
  cadastralRef: string | null,
  datasetUrl: string
): RadiografiaResult['energy'] {
  return {
    status,
    scope,
    cadastralRef,
    certificatesCount: 0,
    buildingCertificatesCount: 0,
    dwellingCertificatesCount: 0,
    ratingDistribution: {},
    useLabel: null,
    consumptionRating: null,
    primaryEnergyKwhM2: null,
    emissionsRating: null,
    co2EmissionsKgM2: null,
    heatingDemandKwhM2: null,
    coolingDemandKwhM2: null,
    insulationValue: null,
    insulationCteRef: null,
    windowsValue: null,
    windowsCteRef: null,
    solarThermal: false,
    solarPv: false,
    energyRehab: false,
    registeredDate: null,
    validityStatus: 'unknown',
    expiresDate: null,
    datasetUrl
  };
}

/**
 * Evaluates official ICAEN energy certificates linked to a 14-char cadastral parcel.
 * Strictly separates building-wide certificates from dwelling summaries and never invents ratings.
 */
export function evaluateEnergyCertificates(
  envelope: DatasetEnvelope<EnergyCertificateRecord[]>,
  cadastralRef: string | null,
  referenceDateIso: string,
  datasetUrl: string
): RadiografiaResult['energy'] {
  if (envelope.status === 'unavailable' || envelope.data === null) {
    return emptyEnergy('unavailable', 'unavailable', cadastralRef, datasetUrl);
  }

  const rated = sortByDateDesc(
    envelope.data.filter((r) => r.consumptionRating !== null || r.emissionsRating !== null)
  );
  if (rated.length === 0) {
    return emptyEnergy(envelope.status, 'not_found', cadastralRef, datasetUrl);
  }

  const buildingCertificatesCount = rated.filter((r) => r.kind === 'building').length;
  const dwellingCertificatesCount = rated.filter((r) => r.kind === 'dwelling').length;
  const ratingDistribution = buildRatingDistribution(rated);

  const buildingCert = rated.find((r) => r.kind === 'building');
  if (buildingCert) {
    const validity = computeValidityStatus(
      buildingCert.registeredDate,
      buildingCert.consumptionRating,
      buildingCert.emissionsRating,
      referenceDateIso
    );
    return {
      status: envelope.status,
      scope: 'building',
      cadastralRef,
      certificatesCount: rated.length,
      buildingCertificatesCount,
      dwellingCertificatesCount,
      ratingDistribution,
      useLabel: buildingCert.useLabel,
      consumptionRating: buildingCert.consumptionRating,
      primaryEnergyKwhM2: buildingCert.primaryEnergyKwhM2,
      emissionsRating: buildingCert.emissionsRating,
      co2EmissionsKgM2: buildingCert.co2EmissionsKgM2,
      heatingDemandKwhM2: buildingCert.heatingDemandKwhM2,
      coolingDemandKwhM2: buildingCert.coolingDemandKwhM2,
      insulationValue: buildingCert.insulationValue,
      insulationCteRef: buildingCert.insulationCteRef,
      windowsValue: buildingCert.windowsValue,
      windowsCteRef: buildingCert.windowsCteRef,
      solarThermal: buildingCert.solarThermal === true,
      solarPv: buildingCert.solarPv === true,
      energyRehab: buildingCert.energyRehab === true,
      registeredDate: buildingCert.registeredDate,
      validityStatus: validity.validityStatus,
      expiresDate: validity.expiresDate,
      datasetUrl
    };
  }

  const consumptionRating = modeRating(rated, 'consumptionRating');
  const emissionsRating = modeRating(rated, 'emissionsRating');
  const latestDate = rated.find((r) => r.registeredDate !== null)?.registeredDate ?? null;
  const validity = computeValidityStatus(
    latestDate,
    consumptionRating,
    emissionsRating,
    referenceDateIso
  );

  return {
    status: envelope.status,
    scope: 'dwelling_summary',
    cadastralRef,
    certificatesCount: rated.length,
    buildingCertificatesCount,
    dwellingCertificatesCount,
    ratingDistribution,
    useLabel: rated[0]?.useLabel ?? null,
    consumptionRating,
    primaryEnergyKwhM2: meanRounded(rated.map((r) => r.primaryEnergyKwhM2)),
    emissionsRating,
    co2EmissionsKgM2: meanRounded(rated.map((r) => r.co2EmissionsKgM2)),
    heatingDemandKwhM2: meanRounded(rated.map((r) => r.heatingDemandKwhM2)),
    coolingDemandKwhM2: meanRounded(rated.map((r) => r.coolingDemandKwhM2)),
    insulationValue: meanRounded(rated.map((r) => r.insulationValue)),
    insulationCteRef: meanRounded(rated.map((r) => r.insulationCteRef)),
    windowsValue: meanRounded(rated.map((r) => r.windowsValue)),
    windowsCteRef: meanRounded(rated.map((r) => r.windowsCteRef)),
    solarThermal: rated.some((r) => r.solarThermal === true),
    solarPv: rated.some((r) => r.solarPv === true),
    energyRehab: rated.some((r) => r.energyRehab === true),
    registeredDate: latestDate,
    validityStatus: validity.validityStatus,
    expiresDate: validity.expiresDate,
    datasetUrl
  };
}
