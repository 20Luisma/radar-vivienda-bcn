import { describe, expect, it } from 'vitest';
import { computeRadiografia } from '../../src/domain/radiografia.js';
import type {
  AirQualityDataset,
  BicingStation,
  CatastroBuilding,
  DatasetEnvelope,
  HutRecord,
  NoiseTerracesDataset,
  ObraRecord
} from '../../src/domain/types.js';
import { SOURCE_META } from '../../src/infrastructure/sources/catalog.js';

const POINT = { lat: 41.39207, lng: 2.15916 };
const TS = '2026-12-18T18:00:00.000Z';

function ok<T>(data: T): DatasetEnvelope<T> {
  return { status: 'ok', fetchedAt: TS, data };
}

describe('domain/radiografia', () => {
  it('aggregates all 5 layers and computes traffic lights accurately', () => {
    const huts: HutRecord[] = [
      {
        expedient: '1',
        license: 'HUTB-1',
        address: 'Balmes 100',
        neighborhood: 'Eixample',
        district: 'EIXAMPLE',
        places: 4,
        lat: 41.39208,
        lng: 2.15917
      },
      {
        expedient: '2',
        license: 'HUTB-2',
        address: 'Balmes 104',
        neighborhood: 'Eixample',
        district: 'EIXAMPLE',
        places: 6,
        lat: 41.39235,
        lng: 2.1591
      },
      {
        expedient: '3',
        license: 'HUTB-3',
        address: 'Provença 210',
        neighborhood: 'Eixample',
        district: 'EIXAMPLE',
        places: 5,
        lat: 41.3925,
        lng: 2.1589
      }
    ];

    const obras: ObraRecord[] = [
      {
        code: 'O1',
        title: 'Obra activa',
        description: '',
        type: 'Urbanització',
        location: 'Balmes',
        neighborhood: 'Eixample',
        district: 'Eixample',
        status: 'En execució',
        startDate: '2026-01-01',
        endDate: '2027-01-01',
        promoter: 'BIMSA',
        url: null,
        lat: 41.3922,
        lng: 2.1592
      }
    ];

    const air: AirQualityDataset = {
      stations: [
        {
          station: {
            id: 43,
            name: 'Barcelona - Eixample',
            address: 'Av Roma',
            neighborhood: 'Eixample',
            district: 'Eixample',
            lat: 41.3853,
            lng: 2.1538
          },
          readings: {
            no2: { code: 8, label: 'NO₂', value: 20, unit: 'µg/m³', measuredAt: '2026-12-18 18:00' },
            pm10: { code: 10, label: 'PM₁₀', value: 18, unit: 'µg/m³', measuredAt: '2026-12-18 18:00' },
            pm25: null,
            o3: null
          }
        }
      ]
    };

    const bicing: BicingStation[] = [
      {
        id: '1',
        name: 'Balmes 108',
        lat: 41.3925,
        lng: 2.1588,
        capacity: 25,
        bikesAvailable: 10,
        mechanicalBikes: 6,
        ebikes: 4,
        docksAvailable: 15,
        inService: true,
        lastReported: TS
      }
    ];

    const noiseTerraces: NoiseTerracesDataset = {
      noiseSegments: [
        {
          id: 'T1',
          lat: 41.3921,
          lng: 2.1592,
          day: '65 - 70 dB(A)',
          evening: '60 - 65 dB(A)',
          night: '55 - 60 dB(A)',
          lden: '65 - 70 dB(A)',
          nightlife: '< 40 dB(A)'
        }
      ],
      terraces: [
        {
          address: 'Balmes 96',
          neighborhood: 'Eixample',
          district: 'Eixample',
          tables: 5,
          chairs: 20,
          validity: 'Anual',
          lat: 41.3919,
          lng: 2.1593
        }
      ]
    };

    const catastro: CatastroBuilding = {
      cadastralRef: '9828208DF2892H',
      address: 'CL BALMES 100',
      distanceMeters: 0,
      yearBuilt: 1924,
      builtAreaM2: 2000,
      avgResidentialAreaM2: 110,
      primaryUse: 'Residencial',
      totalUnits: 12,
      residentialUnits: 10,
      commercialUnits: 2,
      sedeUrl: 'https://www1.sedecatastro.gob.es/'
    };

    const res = computeRadiografia({
      point: POINT,
      generatedAt: TS,
      huts: ok(huts),
      obras: ok(obras),
      airQuality: ok(air),
      bicing: ok(bicing),
      noiseTerraces: ok(noiseTerraces),
      catastro: ok(catastro),
      energy: ok([]),
      rent: { status: 'unavailable' as const, fetchedAt: null, data: null },
      services: ok({
        transports: [{ id: 't1', name: 'Metro - Diagonal', mode: 'metro', lat: 41.3936, lng: 2.1597 }],
        healthCenters: [{ id: 'h1', name: 'CAP Manso', kind: 'cap', address: 'Manso 19', lat: 41.3779, lng: 2.1628 }],
        parks: [{ id: 'p1', name: 'Jardins de Montserrat', address: 'Rosselló 152', lat: 41.3901, lng: 2.1558 }]
      }),
      sourceMeta: SOURCE_META
    });

    expect(res.huts.inBuildingCount).toBe(1);
    expect(res.catastro.iteRequired).toBe(true);
    expect(res.catastro.hutsSharePct).toBe(10);
    expect(res.huts.inRadius100mCount).toBe(3);
    expect(res.huts.totalPlaces100m).toBe(15);
    expect(res.huts.pressureLevel).toBe('moderate');
    expect(res.obras.inRadius150mCount).toBe(1);
    expect(res.obras.level).toBe('low');
    expect(res.airQuality.level).toBe('good');
    expect(res.bicing.bikesAvailable250m).toBe(10);
    expect(res.bicing.availabilityLevel).toBe('high');
    expect(res.noise.noiseLevel).toBe('noisy');
    expect(res.noise.terracesIn75mCount).toBe(1);
    expect(res.summary).toEqual({
      huts: 'amber',
      obras: 'amber',
      airQuality: 'green',
      bicing: 'green',
      noise: 'red'
    });
  });

  it('degrades gracefully to neutral/unavailable when all external layers fail', () => {
    const unavailable = { status: 'unavailable' as const, fetchedAt: null, data: null, error: 'timeout' };
    const res = computeRadiografia({
      point: POINT,
      generatedAt: TS,
      huts: unavailable,
      obras: unavailable,
      airQuality: unavailable,
      bicing: unavailable,
      noiseTerraces: unavailable,
      catastro: unavailable,
      energy: unavailable,
      rent: unavailable,
      services: unavailable,
      sourceMeta: SOURCE_META
    });

    expect(res.huts.pressureLevel).toBe('unavailable');
    expect(res.obras.level).toBe('unavailable');
    expect(res.airQuality.level).toBe('unavailable');
    expect(res.bicing.availabilityLevel).toBe('unavailable');
    expect(res.noise.noiseLevel).toBe('unavailable');
    expect(res.summary).toEqual({
      huts: 'neutral',
      obras: 'neutral',
      airQuality: 'neutral',
      bicing: 'neutral',
      noise: 'neutral'
    });
    expect(res.sources.every((s) => s.status === 'unavailable' && s.error === 'timeout')).toBe(true);
  });

  it('classifies high/very_high huts, none/high obras, moderate/poor air, low/none bicing and quiet/very_noisy noise', () => {
    const manyHuts: HutRecord[] = Array.from({ length: 26 }, (_, i) => ({
      expedient: `E-${i}`,
      license: `HUTB-${i}`,
      address: `C. ${i}`,
      neighborhood: 'Raval',
      district: 'CIUTAT VELLA',
      places: 4,
      lat: POINT.lat + (i % 5) * 0.0001,
      lng: POINT.lng
    }));

    const twoObras: ObraRecord[] = [0, 1].map((i) => ({
      code: `OB-${i}`,
      title: `Obra ${i}`,
      description: '',
      type: 'Edificació',
      location: 'Raval',
      neighborhood: 'Raval',
      district: 'Ciutat Vella',
      status: 'En execució',
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      promoter: 'BIMSA',
      url: null,
      lat: POINT.lat + 0.0002,
      lng: POINT.lng
    }));

    const poorAir: AirQualityDataset = {
      stations: [
        {
          station: { id: 1, name: 'St', address: '', neighborhood: '', district: '', lat: POINT.lat, lng: POINT.lng },
          readings: {
            no2: { code: 8, label: 'NO₂', value: 52, unit: 'µg/m³', measuredAt: TS },
            pm10: { code: 10, label: 'PM₁₀', value: 48, unit: 'µg/m³', measuredAt: TS },
            pm25: null,
            o3: null
          }
        }
      ]
    };

    const lowBicing: BicingStation[] = [
      {
        id: 'b1',
        name: 'St1',
        lat: POINT.lat + 0.0002,
        lng: POINT.lng,
        capacity: 10,
        bikesAvailable: 1,
        mechanicalBikes: 1,
        ebikes: 0,
        docksAvailable: 9,
        inService: true,
        lastReported: TS
      },
      {
        id: 'b2',
        name: 'Off',
        lat: POINT.lat,
        lng: POINT.lng,
        capacity: 10,
        bikesAvailable: 5,
        mechanicalBikes: 5,
        ebikes: 0,
        docksAvailable: 5,
        inService: false,
        lastReported: TS
      }
    ];

    const veryNoisy: NoiseTerracesDataset = {
      noiseSegments: [
        {
          id: 'N1',
          lat: POINT.lat,
          lng: POINT.lng,
          day: '75 - 80 dB(A)',
          evening: '70 - 75 dB(A)',
          night: '65 - 70 dB(A)',
          lden: '75 - 80 dB(A)',
          nightlife: '60 - 65 dB(A)'
        }
      ],
      terraces: []
    };

    const redRes = computeRadiografia({
      point: POINT,
      generatedAt: TS,
      huts: ok(manyHuts),
      obras: ok(twoObras),
      airQuality: ok(poorAir),
      bicing: ok(lowBicing),
      noiseTerraces: ok(veryNoisy),
      catastro: ok({
        cadastralRef: '1',
        address: 'Raval',
        distanceMeters: 0,
        yearBuilt: 2020,
        builtAreaM2: 500,
        avgResidentialAreaM2: 80,
        primaryUse: 'Residencial',
        totalUnits: 6,
        residentialUnits: 6,
        commercialUnits: 0,
        sedeUrl: 'https://www1.sedecatastro.gob.es/'
      }),
      energy: { status: 'unavailable' as const, fetchedAt: null, data: null },
      rent: { status: 'unavailable' as const, fetchedAt: null, data: null },
      services: { status: 'unavailable' as const, fetchedAt: null, data: null },
      sourceMeta: SOURCE_META
    });

    expect(redRes.huts.pressureLevel).toBe('very_high');
    expect(redRes.obras.level).toBe('high');
    expect(redRes.airQuality.level).toBe('poor');
    expect(redRes.bicing.availabilityLevel).toBe('low');
    expect(redRes.noise.noiseLevel).toBe('very_noisy');

    const calmRes = computeRadiografia({
      point: POINT,
      generatedAt: TS,
      huts: ok(manyHuts.slice(0, 12)),
      obras: ok([]),
      airQuality: ok({
        stations: [
          {
            station: { id: 2, name: 'Mod', address: '', neighborhood: '', district: '', lat: POINT.lat, lng: POINT.lng },
            readings: {
              no2: { code: 8, label: 'NO₂', value: 30, unit: 'µg/m³', measuredAt: TS },
              pm10: null,
              pm25: null,
              o3: null
            }
          }
        ]
      }),
      bicing: ok([]),
      noiseTerraces: ok({
        noiseSegments: [
          { id: 'Q1', lat: POINT.lat, lng: POINT.lng, day: '50 - 55 dB(A)', evening: '45 - 50 dB(A)', night: '40 - 45 dB(A)', lden: '50 - 55 dB(A)', nightlife: '< 40 dB(A)' }
        ],
        terraces: []
      }),
      catastro: { status: 'unavailable' as const, fetchedAt: null, data: null },
      energy: { status: 'unavailable' as const, fetchedAt: null, data: null },
      rent: { status: 'unavailable' as const, fetchedAt: null, data: null },
      services: { status: 'unavailable' as const, fetchedAt: null, data: null },
      sourceMeta: SOURCE_META
    });

    expect(calmRes.huts.pressureLevel).toBe('high');
    expect(calmRes.obras.level).toBe('none');
    expect(calmRes.airQuality.level).toBe('moderate');
    expect(calmRes.bicing.availabilityLevel).toBe('none');
    expect(calmRes.noise.noiseLevel).toBe('quiet');

    const modNoiseRes = computeRadiografia({
      point: POINT,
      generatedAt: TS,
      huts: ok([]),
      obras: ok([]),
      airQuality: ok({ stations: [] }),
      bicing: ok([{ ...lowBicing[0]!, bikesAvailable: 4, mechanicalBikes: 2, ebikes: 2 }]),
      noiseTerraces: ok({
        noiseSegments: [
          { id: 'M1', lat: POINT.lat, lng: POINT.lng, day: '60 - 65 dB(A)', evening: '55 - 60 dB(A)', night: '50 - 55 dB(A)', lden: '60 - 65 dB(A)', nightlife: '< 40 dB(A)' }
        ],
        terraces: []
      }),
      catastro: { status: 'unavailable' as const, fetchedAt: null, data: null },
      energy: { status: 'unavailable' as const, fetchedAt: null, data: null },
      rent: { status: 'unavailable' as const, fetchedAt: null, data: null },
      services: { status: 'unavailable' as const, fetchedAt: null, data: null },
      sourceMeta: SOURCE_META
    });

    expect(modNoiseRes.airQuality.level).toBe('unavailable');
    expect(modNoiseRes.bicing.availabilityLevel).toBe('moderate');
    expect(modNoiseRes.noise.noiseLevel).toBe('moderate');
  });
});
