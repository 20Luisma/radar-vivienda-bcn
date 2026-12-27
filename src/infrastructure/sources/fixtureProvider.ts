import type { Coordinates, DatasetEnvelope, SearchSuggestion } from '../../domain/types.js';
import type {
  AirQualityDataset,
  BicingStation,
  CatastroBuilding,
  EnergyCertificateRecord,
  EssentialServicesDataset,
  HutRecord,
  NoiseTerracesDataset,
  ObraRecord,
  RentDataset
} from '../../domain/types.js';
import type { DataProvider } from './liveProvider.js';

const FIXED_TIME = '2026-12-18T18:00:00.000Z';

const FIXTURE_HUTS: HutRecord[] = [
  {
    expedient: '02-2019-0011',
    license: 'HUTB-004120',
    address: 'Carrer de Balmes, 100',
    neighborhood: "l'Antiga Esquerra de l'Eixample",
    district: 'EIXAMPLE',
    places: 4,
    lat: 41.39207,
    lng: 2.15916
  },
  {
    expedient: '02-2018-0412',
    license: 'HUTB-004882',
    address: 'Carrer de Provença, 214',
    neighborhood: "l'Antiga Esquerra de l'Eixample",
    district: 'EIXAMPLE',
    places: 6,
    lat: 41.39245,
    lng: 2.15892
  },
  {
    expedient: '02-2020-0220',
    license: 'HUTB-009102',
    address: 'Rambla de Catalunya, 88',
    neighborhood: "la Dreta de l'Eixample",
    district: 'EIXAMPLE',
    places: 5,
    lat: 41.39175,
    lng: 2.1601
  },
  {
    expedient: '01-2015-0101',
    license: 'HUTB-001111',
    address: 'Carrer de Sant Pau, 42',
    neighborhood: 'el Raval',
    district: 'CIUTAT VELLA',
    places: 4,
    lat: 41.3789,
    lng: 2.1704
  }
];

const FIXTURE_OBRAS: ObraRecord[] = [
  {
    code: '02-2026G0012',
    title: 'Reurbanització vorera Carrer de Provença',
    description: 'Ampliació de vorera i renovació de clavegueram.',
    type: 'Urbanització',
    location: 'C. Provença amb C. Balmes',
    neighborhood: "l'Antiga Esquerra de l'Eixample",
    district: 'Eixample',
    status: 'En execució',
    startDate: '2026-09-01',
    endDate: '2027-03-15',
    promoter: 'BIMSA',
    url: 'https://opendata-ajuntament.barcelona.cat/',
    lat: 41.3925,
    lng: 2.1587
  }
];

const FIXTURE_AIR: AirQualityDataset = {
  stations: [
    {
      station: {
        id: 43,
        name: 'Barcelona - Eixample',
        address: 'Av. Roma - Comte dUrgell',
        neighborhood: "l'Antiga Esquerra de l'Eixample",
        district: 'Eixample',
        lat: 41.3853,
        lng: 2.1538
      },
      readings: {
        no2: { code: 8, label: 'NO₂', value: 29.4, unit: 'µg/m³', measuredAt: '2026-12-18 18:00' },
        pm10: { code: 10, label: 'PM₁₀', value: 21.0, unit: 'µg/m³', measuredAt: '2026-12-18 18:00' },
        pm25: { code: 9, label: 'PM₂.₅', value: 11.2, unit: 'µg/m³', measuredAt: '2026-12-18 18:00' },
        o3: { code: 14, label: 'O₃', value: 44.5, unit: 'µg/m³', measuredAt: '2026-12-18 18:00' }
      }
    }
  ]
};

const FIXTURE_BICING: BicingStation[] = [
  {
    id: '101',
    name: 'C. BALMES, 108',
    lat: 41.3926,
    lng: 2.1585,
    capacity: 28,
    bikesAvailable: 12,
    mechanicalBikes: 7,
    ebikes: 5,
    docksAvailable: 16,
    inService: true,
    lastReported: FIXED_TIME
  },
  {
    id: '102',
    name: 'C. VALÈNCIA, 211',
    lat: 41.3909,
    lng: 2.1597,
    capacity: 22,
    bikesAvailable: 5,
    mechanicalBikes: 3,
    ebikes: 2,
    docksAvailable: 17,
    inService: true,
    lastReported: FIXED_TIME
  }
];

const FIXTURE_NOISE_TERRACES: NoiseTerracesDataset = {
  noiseSegments: [
    {
      id: 'T00100A',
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
      address: 'C. BALMES, 96',
      neighborhood: "l'Antiga Esquerra de l'Eixample",
      district: 'Eixample',
      tables: 6,
      chairs: 24,
      validity: 'Anual',
      lat: 41.3919,
      lng: 2.1594
    }
  ]
};

const FIXTURE_CATASTRO: CatastroBuilding = {
  cadastralRef: '9828208DF2892H',
  address: 'CL BALMES 100, BARCELONA',
  distanceMeters: 0,
  yearBuilt: 1924,
  builtAreaM2: 2480,
  avgResidentialAreaM2: 118,
  primaryUse: 'Residencial',
  totalUnits: 18,
  residentialUnits: 16,
  commercialUnits: 2,
  sedeUrl:
    'https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx?del=8&muni=900&rc1=9828208&rc2=DF2892H'
};

const FIXTURE_ENERGY: Record<string, EnergyCertificateRecord[]> = {
  '9828208DF2892H': [
    {
      kind: 'building',
      useLabel: "Bloc d'habitatges plurifamiliar",
      registeredDate: '2023-05-15',
      consumptionRating: 'E',
      primaryEnergyKwhM2: 176.4,
      emissionsRating: 'E',
      co2EmissionsKgM2: 36.8,
      heatingDemandKwhM2: 84.2,
      coolingDemandKwhM2: 6.1,
      insulationValue: 1.69,
      insulationCteRef: 0.49,
      windowsValue: 3.91,
      windowsCteRef: 2.1,
      solarThermal: false,
      solarPv: false,
      energyRehab: false
    },
    {
      kind: 'dwelling',
      useLabel: "Habitatge individual en bloc d'habitatges",
      registeredDate: '2022-11-04',
      consumptionRating: 'F',
      primaryEnergyKwhM2: 210.5,
      emissionsRating: 'E',
      co2EmissionsKgM2: 41.2,
      heatingDemandKwhM2: 96.0,
      coolingDemandKwhM2: 7.4,
      insulationValue: 1.72,
      insulationCteRef: 0.49,
      windowsValue: 4.1,
      windowsCteRef: 2.1,
      solarThermal: false,
      solarPv: false,
      energyRehab: false
    },
    {
      kind: 'dwelling',
      useLabel: "Habitatge individual en bloc d'habitatges",
      registeredDate: '2024-02-20',
      consumptionRating: 'E',
      primaryEnergyKwhM2: 162.0,
      emissionsRating: 'D',
      co2EmissionsKgM2: 31.0,
      heatingDemandKwhM2: 74.5,
      coolingDemandKwhM2: 5.2,
      insulationValue: 1.55,
      insulationCteRef: 0.49,
      windowsValue: 3.4,
      windowsCteRef: 2.1,
      solarThermal: true,
      solarPv: false,
      energyRehab: true
    }
  ]
};

const FIXTURE_RENT: RentDataset = {
  latestPeriodDate: '2026-04-01',
  city: {
    territory: 'Barcelona',
    territoryKey: 'barcelona',
    type: 'municipi',
    order: -1,
    periodDate: '2026-04-01',
    year: 2026,
    quarter: 2,
    monthlyEur: 1140.89,
    eurPerM2: 17.13,
    contractsCount: 7845,
    prevYearMonthlyEur: 1135.55,
    prevYearEurPerM2: 16.56
  },
  districts: [
    {
      territory: 'Eixample',
      territoryKey: 'eixample',
      type: 'districte',
      order: 2,
      periodDate: '2026-04-01',
      year: 2026,
      quarter: 2,
      monthlyEur: 1340.5,
      eurPerM2: 18.9,
      contractsCount: 1210,
      prevYearMonthlyEur: 1298.2,
      prevYearEurPerM2: 18.1
    },
    {
      territory: 'Ciutat Vella',
      territoryKey: 'ciutat vella',
      type: 'districte',
      order: 1,
      periodDate: '2026-04-01',
      year: 2026,
      quarter: 2,
      monthlyEur: 1180.0,
      eurPerM2: 19.2,
      contractsCount: 620,
      prevYearMonthlyEur: 1145.0,
      prevYearEurPerM2: 18.4
    }
  ],
  neighborhoods: [
    {
      territory: "l'Antiga Esquerra de l'Eixample",
      territoryKey: 'l antiga esquerra de l eixample',
      type: 'barri',
      order: 8,
      periodDate: '2026-04-01',
      year: 2026,
      quarter: 2,
      monthlyEur: 1365.4,
      eurPerM2: 18.85,
      contractsCount: 312,
      prevYearMonthlyEur: 1312.9,
      prevYearEurPerM2: 18.1
    },
    {
      territory: 'el Raval',
      territoryKey: 'el raval',
      type: 'barri',
      order: 1,
      periodDate: '2026-04-01',
      year: 2026,
      quarter: 2,
      monthlyEur: 1042.1,
      eurPerM2: 18.4,
      contractsCount: 245,
      prevYearMonthlyEur: 1010.0,
      prevYearEurPerM2: 17.85
    },
    {
      territory: "la Dreta de l'Eixample",
      territoryKey: 'la dreta de l eixample',
      type: 'barri',
      order: 7,
      periodDate: '2026-04-01',
      year: 2026,
      quarter: 2,
      monthlyEur: 1520.0,
      eurPerM2: 19.6,
      contractsCount: 280,
      prevYearMonthlyEur: 1470.0,
      prevYearEurPerM2: 18.9
    }
  ]
};

const FIXTURE_SUGGESTIONS: SearchSuggestion[] = [
  {
    label: 'Carrer de Balmes 98-100, Barcelona',
    street: 'Carrer de Balmes 100',
    postalCode: '08008',
    lat: 41.39207,
    lng: 2.15916
  },
  {
    label: 'Carrer de Sant Pau 42, Barcelona',
    street: 'Carrer de Sant Pau 42',
    postalCode: '08001',
    lat: 41.3789,
    lng: 2.1704
  },
  {
    label: 'Plaça del Diamant 1, Barcelona',
    street: 'Plaça del Diamant 1',
    postalCode: '08012',
    lat: 41.4036,
    lng: 2.1559
  }
];

const FIXTURE_SERVICES: EssentialServicesDataset = {
  transports: [
    {
      id: 'K001_1',
      name: 'Metro (L3, L5) - Diagonal',
      mode: 'metro',
      lat: 41.3936,
      lng: 2.1597
    },
    {
      id: 'K002_1',
      name: 'FGC - Provença',
      mode: 'fgc',
      lat: 41.3931,
      lng: 2.1582
    }
  ],
  healthCenters: [
    {
      id: '994001001',
      name: 'CAP Manso',
      kind: 'cap',
      address: 'C. de Manso, 19',
      lat: 41.3779,
      lng: 2.1628
    },
    {
      id: '994001002',
      name: 'CUAP Ciutat Vella - Peracamps',
      kind: 'cuap',
      address: 'Av. de les Drassanes, 13',
      lat: 41.3765,
      lng: 2.1722
    }
  ],
  parks: [
    {
      id: '994002001',
      name: 'Jardins de Montserrat',
      address: 'C. de Rosselló, 152',
      lat: 41.3901,
      lng: 2.1558
    },
    {
      id: '994002002',
      name: 'Parc de Joan Miró',
      address: "C. d'Aragó, 2",
      lat: 41.3777,
      lng: 2.1489
    }
  ]
};

/** Deterministic offline fixture provider used in E2E and isolated verification runs. */
export class FixtureDataProvider implements DataProvider {
  async getHuts(): Promise<DatasetEnvelope<HutRecord[]>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_HUTS };
  }

  async getObras(): Promise<DatasetEnvelope<ObraRecord[]>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_OBRAS };
  }

  async getAirQuality(): Promise<DatasetEnvelope<AirQualityDataset>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_AIR };
  }

  async getBicing(): Promise<DatasetEnvelope<BicingStation[]>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_BICING };
  }

  async getNoiseTerraces(): Promise<DatasetEnvelope<NoiseTerracesDataset>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_NOISE_TERRACES };
  }

  async getCatastro(_point: Coordinates): Promise<DatasetEnvelope<CatastroBuilding>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_CATASTRO };
  }

  async getEnergyCertificates(
    cadastralRef: string | null
  ): Promise<DatasetEnvelope<EnergyCertificateRecord[]>> {
    const ref = cadastralRef?.trim().toUpperCase() ?? '';
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_ENERGY[ref] ?? [] };
  }

  async getRent(): Promise<DatasetEnvelope<RentDataset>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_RENT };
  }

  async getServices(): Promise<DatasetEnvelope<EssentialServicesDataset>> {
    return { status: 'ok', fetchedAt: FIXED_TIME, data: FIXTURE_SERVICES };
  }

  async searchAddress(query: string): Promise<SearchSuggestion[]> {
    const q = query.trim().toLowerCase();
    return FIXTURE_SUGGESTIONS.filter((s) => s.label.toLowerCase().includes(q));
  }
}
