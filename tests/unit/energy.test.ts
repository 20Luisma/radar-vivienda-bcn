import os from 'node:os';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeValidityStatus,
  evaluateEnergyCertificates
} from '../../src/domain/energy.js';
import type { EnergyCertificateRecord } from '../../src/domain/types.js';
import { DiskCacheStore } from '../../src/infrastructure/cache.js';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import {
  fetchEnergyCertificates,
  parseIcaenEnergyPayload
} from '../../src/infrastructure/sources/energyClient.js';

const DATASET_URL = 'https://analisi.transparenciacatalunya.cat/d/j6ii-t3w2';
const tempDirs: string[] = [];

async function makeTempCache() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'radar-energy-'));
  tempDirs.push(dir);
  return new DiskCacheStore(dir);
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('domain/energy validity & aggregation', () => {
  it('computes 5-year validity for G and 10-year validity for A-F (RD 390/2021)', () => {
    expect(computeValidityStatus('2020-05-03', 'G', 'F', '2026-12-23')).toEqual({
      validityStatus: 'expired',
      expiresDate: '2025-05-03'
    });
    expect(computeValidityStatus('2022-05-03', 'E', 'G', '2026-12-23')).toEqual({
      validityStatus: 'valid',
      expiresDate: '2027-05-03'
    });
    expect(computeValidityStatus('2019-05-03', 'E', 'E', '2026-12-23')).toEqual({
      validityStatus: 'valid',
      expiresDate: '2029-05-03'
    });
    expect(computeValidityStatus('2015-01-10', 'D', 'D', '2026-12-23')).toEqual({
      validityStatus: 'expired',
      expiresDate: '2025-01-10'
    });
    expect(computeValidityStatus('2020-02-29', 'F', 'F', '2026-12-23')).toEqual({
      validityStatus: 'valid',
      expiresDate: '2030-02-28'
    });
    expect(computeValidityStatus(null, 'E', 'E', '2026-12-23')).toEqual({
      validityStatus: 'unknown',
      expiresDate: null
    });
  });

  it('prefers latest building certificate over dwelling certificates', () => {
    const records: EnergyCertificateRecord[] = [
      {
        kind: 'dwelling',
        useLabel: "Habitatge individual en bloc d'habitatges",
        registeredDate: '2025-01-10',
        consumptionRating: 'D',
        primaryEnergyKwhM2: 120,
        emissionsRating: 'C',
        co2EmissionsKgM2: 20,
        heatingDemandKwhM2: 50,
        coolingDemandKwhM2: 4,
        insulationValue: 1.1,
        insulationCteRef: 0.49,
        windowsValue: 2.8,
        windowsCteRef: 2.1,
        solarThermal: true,
        solarPv: false,
        energyRehab: false
      },
      {
        kind: 'building',
        useLabel: "Bloc d'habitatges plurifamiliar",
        registeredDate: '2019-05-03',
        consumptionRating: 'E',
        primaryEnergyKwhM2: 187.21,
        emissionsRating: 'E',
        co2EmissionsKgM2: 39.13,
        heatingDemandKwhM2: 87.91,
        coolingDemandKwhM2: 5.63,
        insulationValue: 1.69,
        insulationCteRef: 0.49,
        windowsValue: 3.91,
        windowsCteRef: 2.1,
        solarThermal: false,
        solarPv: false,
        energyRehab: false
      }
    ];

    const res = evaluateEnergyCertificates(
      { status: 'ok', fetchedAt: '2026-12-23T00:00:00.000Z', data: records },
      '0730607DF3803B',
      '2026-12-23T00:00:00.000Z',
      DATASET_URL
    );

    expect(res.scope).toBe('building');
    expect(res.consumptionRating).toBe('E');
    expect(res.primaryEnergyKwhM2).toBe(187.21);
    expect(res.certificatesCount).toBe(2);
    expect(res.buildingCertificatesCount).toBe(1);
    expect(res.dwellingCertificatesCount).toBe(1);
    expect(res.ratingDistribution).toEqual({ D: 1, E: 1 });
    expect(res.primaryEnergyMinKwhM2).toBe(120);
    expect(res.primaryEnergyMaxKwhM2).toBe(187.2);
    expect(res.co2EmissionsMinKgM2).toBe(20);
    expect(res.co2EmissionsMaxKgM2).toBe(39.1);
    expect(res.validityStatus).toBe('valid');
    expect(res.expiresDate).toBe('2029-05-03');
    expect(res.solarThermal).toBe(false);
  });

  it('returns factual distribution and min-max ranges without averages for dwelling_summary', () => {
    const records: EnergyCertificateRecord[] = [
      {
        kind: 'dwelling',
        useLabel: 'Habitatge individual',
        registeredDate: '2024-06-01',
        consumptionRating: 'E',
        primaryEnergyKwhM2: 150.25,
        emissionsRating: 'D',
        co2EmissionsKgM2: 30.0,
        heatingDemandKwhM2: 70.0,
        coolingDemandKwhM2: 5.0,
        insulationValue: 1.4,
        insulationCteRef: 0.5,
        windowsValue: 3.2,
        windowsCteRef: 2.1,
        solarThermal: true,
        solarPv: false,
        energyRehab: false
      },
      {
        kind: 'dwelling',
        useLabel: 'Habitatge individual',
        registeredDate: '2021-01-15',
        consumptionRating: 'F',
        primaryEnergyKwhM2: 200.0,
        emissionsRating: 'E',
        co2EmissionsKgM2: 40.0,
        heatingDemandKwhM2: 90.0,
        coolingDemandKwhM2: 8.0,
        insulationValue: 1.8,
        insulationCteRef: 0.5,
        windowsValue: 4.0,
        windowsCteRef: 2.1,
        solarThermal: false,
        solarPv: true,
        energyRehab: true
      }
    ];

    const res = evaluateEnergyCertificates(
      { status: 'ok', fetchedAt: '2026-12-23T00:00:00.000Z', data: records },
      '9850801DF2895B',
      '2026-12-23T00:00:00.000Z',
      DATASET_URL
    );

    expect(res.scope).toBe('dwelling_summary');
    expect(res.buildingCertificatesCount).toBe(0);
    expect(res.dwellingCertificatesCount).toBe(2);
    expect(res.ratingDistribution).toEqual({ E: 1, F: 1 });
    expect(res.consumptionRating).toBeNull();
    expect(res.emissionsRating).toBeNull();
    expect(res.primaryEnergyKwhM2).toBeNull();
    expect(res.co2EmissionsKgM2).toBeNull();
    expect(res.primaryEnergyMinKwhM2).toBe(150.3);
    expect(res.primaryEnergyMaxKwhM2).toBe(200);
    expect(res.co2EmissionsMinKgM2).toBe(30);
    expect(res.co2EmissionsMaxKgM2).toBe(40);
    expect(res.heatingDemandKwhM2).toBeNull();
    expect(res.coolingDemandKwhM2).toBeNull();
    expect(res.validityStatus).toBe('unknown');
    expect(res.expiresDate).toBeNull();
    expect(res.registeredDate).toBe('2024-06-01');
    expect(res.solarThermal).toBe(false);
    expect(res.solarPv).toBe(false);
    expect(res.energyRehab).toBe(false);
  });

  it('returns not_found when empty and unavailable when upstream fails', () => {
    const empty = evaluateEnergyCertificates(
      { status: 'ok', fetchedAt: '2026-12-23T00:00:00.000Z', data: [] },
      '9828208DF2892H',
      '2026-12-23T00:00:00.000Z',
      DATASET_URL
    );
    expect(empty.scope).toBe('not_found');
    expect(empty.consumptionRating).toBeNull();
    expect(empty.buildingCertificatesCount).toBe(0);
    expect(empty.dwellingCertificatesCount).toBe(0);
    expect(empty.ratingDistribution).toEqual({});

    const fail = evaluateEnergyCertificates(
      { status: 'unavailable', fetchedAt: null, data: null, error: 'timeout' },
      '9828208DF2892H',
      '2026-12-23T00:00:00.000Z',
      DATASET_URL
    );
    expect(fail.scope).toBe('unavailable');
    expect(fail.status).toBe('unavailable');
  });
});

describe('infrastructure/sources/energyClient', () => {
  it('excludes Terciari and local rows, omits pis/porta, and ignores cost_anual_aproximat_d_energia', () => {
    const parsed = parseIcaenEnergyPayload([
      {
        referencia_cadastral: '0730607DF3803B0001AA',
        us_edifici: 'Terciari',
        qualificaci_de_consum_d: 'C',
        energia_prim_ria_no_renovable: '99.1',
        data_entrada: '2024-01-01T00:00:00.000'
      },
      {
        referencia_cadastral: '0730607DF3803B0002BB',
        us_edifici: "Bloc d'habitatges plurifamiliar",
        pis: 'local 1',
        porta: 'A',
        qualificaci_de_consum_d: 'D',
        data_entrada: '2024-01-01T00:00:00.000'
      },
      {
        referencia_cadastral: '0730607DF3803B0003CC',
        us_edifici: "Bloc d'habitatges plurifamiliar",
        pis: '3',
        porta: '2',
        data_entrada: '2019-05-03T00:00:00.000',
        qualificaci_de_consum_d: 'e',
        energia_prim_ria_no_renovable: '187,21',
        qualificacio_d_emissions: 'E',
        emissions_de_co2: '39.13',
        energia_calefacci_demanda: '87.91',
        energia_refrigeraci_demanda: '5.63',
        valor_aillaments: '1.69',
        valor_aillaments_cte: '0.49',
        valor_finestres: '3.91',
        valor_finestres_cte: '2.1',
        solar_termica: 'Sí',
        solar_fotovoltaica: 'No',
        rehabilitacio_energetica: 'false',
        cost_anual_aproximat_d_energia: '9.82'
      },
      {
        us_edifici: "Habitatge individual en bloc d'habitatges",
        data_entrada: '15/06/2023',
        qualificaci_de_consum_d: 'X',
        qualificacio_d_emissions: 'F'
      }
    ]);

    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      kind: 'building',
      registeredDate: '2019-05-03',
      consumptionRating: 'E',
      primaryEnergyKwhM2: 187.21,
      emissionsRating: 'E',
      co2EmissionsKgM2: 39.13,
      solarThermal: true,
      solarPv: false,
      energyRehab: false
    });
    expect('pis' in parsed[0]!).toBe(false);
    expect('porta' in parsed[0]!).toBe(false);
    expect(parsed[1]).toMatchObject({
      kind: 'dwelling',
      registeredDate: '2023-06-15',
      consumptionRating: null,
      emissionsRating: 'F'
    });
  });

  it('skips query for invalid cadastral ref, caches hits, and falls back to stale/unavailable', async () => {
    const cache = await makeTempCache();
    const logger = new ErrorLogger('/tmp/radar-energy-logs');
    const fetchMock = vi.fn<typeof fetch>();

    const invalid = await fetchEnergyCertificates({
      cadastralRef: 'INVALID',
      cache,
      logger,
      timeoutMs: 5000,
      fetchImpl: fetchMock
    });
    expect(invalid.status).toBe('ok');
    expect(invalid.data).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            us_edifici: "Bloc d'habitatges plurifamiliar",
            data_entrada: '2019-05-03T00:00:00.000',
            qualificaci_de_consum_d: 'E',
            energia_prim_ria_no_renovable: '187.21',
            qualificacio_d_emissions: 'E',
            emissions_de_co2: '39.13'
          }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const first = await fetchEnergyCertificates({
      cadastralRef: '0730607df3803b',
      cache,
      logger,
      timeoutMs: 5000,
      fetchImpl: fetchMock
    });
    expect(first.status).toBe('ok');
    expect(first.data).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const cachedHit = await fetchEnergyCertificates({
      cadastralRef: '0730607DF3803B',
      cache,
      logger,
      timeoutMs: 5000,
      fetchImpl: fetchMock
    });
    expect(cachedHit.status).toBe('ok');
    expect(cachedHit.data).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Verify stale fallback when cached entry expires and upstream fails
    await cache.write('energy_v1_9820403DF2892C', [], -1);
    const staleFetch = vi.fn<typeof fetch>().mockRejectedValue(new Error('timeout'));
    const stale = await fetchEnergyCertificates({
      cadastralRef: '9820403DF2892C',
      cache,
      logger,
      timeoutMs: 5000,
      fetchImpl: staleFetch
    });
    expect(stale.status).toBe('stale');
    expect(stale.data).toEqual([]);

    const failFetch = vi.fn<typeof fetch>().mockRejectedValue(new Error('network down'));
    const unavailable = await fetchEnergyCertificates({
      cadastralRef: '9820403DF2892B',
      cache,
      logger,
      timeoutMs: 5000,
      fetchImpl: failFetch
    });
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.data).toBeNull();
  });
});
