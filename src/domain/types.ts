import type { RentEvaluation } from './rent.js';

export type {
  RentDataset,
  RentEvaluation,
  RentPriceBand,
  RentScope,
  RentTerritorySnapshot,
  RentTerritoryType
} from './rent.js';

export interface Coordinates {
  lat: number;
  lng: number;
}

export type LayerStatus = 'ok' | 'stale' | 'unavailable';

export type TrafficLight = 'green' | 'amber' | 'red' | 'neutral';

export interface DatasetEnvelope<T> {
  status: LayerStatus;
  fetchedAt: string | null;
  data: T | null;
  error?: string;
}

export interface HutRecord {
  expedient: string;
  license: string;
  address: string;
  neighborhood: string;
  district: string;
  places: number;
  lat: number;
  lng: number;
}

export interface ObraRecord {
  code: string;
  title: string;
  description: string;
  type: string;
  location: string;
  neighborhood: string;
  district: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  promoter: string;
  url: string | null;
  lat: number;
  lng: number;
}

export interface AirStation {
  id: number;
  name: string;
  address: string;
  neighborhood: string;
  district: string;
  lat: number;
  lng: number;
}

export interface AirPollutantReading {
  code: number;
  label: string;
  value: number;
  unit: string;
  measuredAt: string;
}

export interface AirQualityStationSnapshot {
  station: AirStation;
  readings: {
    no2: AirPollutantReading | null;
    pm10: AirPollutantReading | null;
    pm25: AirPollutantReading | null;
    o3: AirPollutantReading | null;
  };
}

export interface AirQualityDataset {
  stations: AirQualityStationSnapshot[];
}

export interface BicingStation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  capacity: number;
  bikesAvailable: number;
  mechanicalBikes: number;
  ebikes: number;
  docksAvailable: number;
  inService: boolean;
  lastReported: string | null;
}

export interface TerraceRecord {
  address: string;
  neighborhood: string;
  district: string;
  tables: number;
  chairs: number;
  validity: string;
  lat: number;
  lng: number;
}

export interface NoiseSegment {
  id: string;
  lat: number;
  lng: number;
  day: string;
  evening: string;
  night: string;
  lden: string;
  nightlife: string;
}

export interface NoiseTerracesDataset {
  noiseSegments: NoiseSegment[];
  terraces: TerraceRecord[];
}

export type TransportMode = 'metro' | 'fgc' | 'rodalies' | 'tram';

export interface TransportStopRecord {
  id: string;
  name: string;
  mode: TransportMode;
  lat: number;
  lng: number;
}

export interface HealthCenterRecord {
  id: string;
  name: string;
  kind: 'cap' | 'cuap';
  address: string | null;
  lat: number;
  lng: number;
}

export interface ParkRecord {
  id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
}

export interface EssentialServicesDataset {
  transports: TransportStopRecord[];
  healthCenters: HealthCenterRecord[];
  parks: ParkRecord[];
}

export interface NearbyServiceItem {
  name: string;
  kind: TransportMode | 'cap' | 'cuap' | 'park';
  address: string | null;
  distanceMeters: number;
  walkMinutes: number;
  lat: number;
  lng: number;
}

export interface CatastroBuilding {
  cadastralRef: string;
  address: string;
  distanceMeters: number;
  yearBuilt: number | null;
  builtAreaM2: number | null;
  avgResidentialAreaM2: number | null;
  primaryUse: string | null;
  totalUnits: number;
  residentialUnits: number;
  commercialUnits: number;
  sedeUrl: string;
}

export type EnergyRating = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type EnergyCertificateScope = 'building' | 'dwelling_summary' | 'not_found' | 'unavailable';

export type EnergyValidityStatus = 'valid' | 'expired' | 'unknown';

export interface EnergyCertificateRecord {
  kind: 'building' | 'dwelling';
  useLabel: string;
  registeredDate: string | null;
  consumptionRating: EnergyRating | null;
  primaryEnergyKwhM2: number | null;
  emissionsRating: EnergyRating | null;
  co2EmissionsKgM2: number | null;
  heatingDemandKwhM2: number | null;
  coolingDemandKwhM2: number | null;
  insulationValue: number | null;
  insulationCteRef: number | null;
  windowsValue: number | null;
  windowsCteRef: number | null;
  solarThermal: boolean | null;
  solarPv: boolean | null;
  energyRehab: boolean | null;
}

export interface NearbyHutItem {
  license: string;
  address: string;
  places: number;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export interface NearbyObraItem {
  code: string;
  title: string;
  type: string;
  location: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  url: string | null;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export interface NearbyBicingItem {
  id: string;
  name: string;
  bikesAvailable: number;
  mechanicalBikes: number;
  ebikes: number;
  docksAvailable: number;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export interface NearbyTerraceItem {
  address: string;
  tables: number;
  chairs: number;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export interface SourceAttribution {
  key:
    | 'huts'
    | 'obras'
    | 'airQuality'
    | 'bicing'
    | 'noiseTerraces'
    | 'catastro'
    | 'services'
    | 'energy'
    | 'rent';
  status: LayerStatus;
  fetchedAt: string | null;
  publisher: string;
  datasetUrl: string;
  extraDatasets?: readonly { key: string; url: string }[];
  error?: string;
}

export interface RadiografiaSummary {
  huts: TrafficLight;
  obras: TrafficLight;
  airQuality: TrafficLight;
  bicing: TrafficLight;
  noise: TrafficLight;
}

export interface RadiografiaResult {
  query: Coordinates;
  generatedAt: string;
  summary: RadiografiaSummary;
  huts: {
    status: LayerStatus;
    inBuildingCount: number;
    buildingMatchMode: 'address' | 'radius_18m';
    inRadius100mCount: number;
    totalPlaces100m: number;
    neighborhoodName: string | null;
    districtName: string | null;
    neighborhoodTotalCount: number;
    pressureLevel: 'low' | 'moderate' | 'high' | 'very_high' | 'unavailable';
    nearest: NearbyHutItem[];
  };
  obras: {
    status: LayerStatus;
    inRadius150mCount: number;
    inRadius300mCount: number;
    level: 'none' | 'low' | 'high' | 'unavailable';
    nearby: NearbyObraItem[];
  };
  airQuality: {
    status: LayerStatus;
    stationName: string | null;
    stationDistanceMeters: number | null;
    level: 'good' | 'moderate' | 'poor' | 'unavailable';
    no2: AirPollutantReading | null;
    pm10: AirPollutantReading | null;
    pm25: AirPollutantReading | null;
    o3: AirPollutantReading | null;
  };
  bicing: {
    status: LayerStatus;
    stationsIn250mCount: number;
    bikesAvailable250m: number;
    mechanicalBikes250m: number;
    ebikes250m: number;
    docksAvailable250m: number;
    availabilityLevel: 'high' | 'moderate' | 'low' | 'none' | 'unavailable';
    nearestStation: NearbyBicingItem | null;
    nearby: NearbyBicingItem[];
  };
  noise: {
    status: LayerStatus;
    segmentDistanceMeters: number | null;
    day: string | null;
    evening: string | null;
    night: string | null;
    lden: string | null;
    nightlife: string | null;
    noiseLevel: 'quiet' | 'moderate' | 'noisy' | 'very_noisy' | 'unavailable';
    terracesIn75mCount: number;
    terraceTables75m: number;
    terraceChairs75m: number;
    nearbyTerraces: NearbyTerraceItem[];
  };
  catastro: {
    status: LayerStatus;
    cadastralRef: string | null;
    address: string | null;
    distanceMeters: number | null;
    yearBuilt: number | null;
    buildingAgeYears: number | null;
    iteRequired: boolean;
    builtAreaM2: number | null;
    avgResidentialAreaM2: number | null;
    primaryUse: string | null;
    totalUnits: number;
    residentialUnits: number;
    commercialUnits: number;
    hutsSharePct: number | null;
    ageBand: 'new' | 'mid' | 'ite_required' | 'unavailable';
    sedeUrl: string | null;
  };
  energy: {
    status: LayerStatus;
    scope: EnergyCertificateScope;
    cadastralRef: string | null;
    certificatesCount: number;
    buildingCertificatesCount: number;
    dwellingCertificatesCount: number;
    ratingDistribution: Partial<Record<EnergyRating, number>>;
    useLabel: string | null;
    consumptionRating: EnergyRating | null;
    primaryEnergyKwhM2: number | null;
    primaryEnergyMinKwhM2: number | null;
    primaryEnergyMaxKwhM2: number | null;
    emissionsRating: EnergyRating | null;
    co2EmissionsKgM2: number | null;
    co2EmissionsMinKgM2: number | null;
    co2EmissionsMaxKgM2: number | null;
    heatingDemandKwhM2: number | null;
    coolingDemandKwhM2: number | null;
    insulationValue: number | null;
    insulationCteRef: number | null;
    windowsValue: number | null;
    windowsCteRef: number | null;
    solarThermal: boolean;
    solarPv: boolean;
    energyRehab: boolean;
    registeredDate: string | null;
    validityStatus: EnergyValidityStatus;
    expiresDate: string | null;
    datasetUrl: string;
  };
  rent: RentEvaluation;
  services: {
    status: LayerStatus;
    accessLevel: 'excellent' | 'good' | 'moderate' | 'unavailable';
    transportIn500mCount: number;
    healthIn750mCount: number;
    parksIn500mCount: number;
    nearestTransport: NearbyServiceItem | null;
    nearestHealth: NearbyServiceItem | null;
    nearestPark: NearbyServiceItem | null;
    nearbyTransport: NearbyServiceItem[];
    nearbyHealth: NearbyServiceItem[];
    nearbyParks: NearbyServiceItem[];
  };
  sources: SourceAttribution[];
}

export interface SearchSuggestion {
  label: string;
  street: string;
  postalCode: string | null;
  lat: number;
  lng: number;
}
