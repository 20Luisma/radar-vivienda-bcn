import { addressesMatchBuilding, parseStreetAddress } from './addressMatch.js';
import { haversineMeters } from './geo.js';
import type {
  AirQualityDataset,
  BicingStation,
  Coordinates,
  DatasetEnvelope,
  HutRecord,
  NearbyBicingItem,
  NearbyHutItem,
  NearbyObraItem,
  NearbyTerraceItem,
  NoiseSegment,
  NoiseTerracesDataset,
  ObraRecord
} from './types.js';

const BUILDING_RADIUS_M = 18;
const BUILDING_ADDRESS_MAX_RADIUS_M = 60;
const HUT_RADIUS_M = 100;
const HUT_PREVIEW_RADIUS_M = 150;
const OBRA_NEAR_M = 150;
const OBRA_RADIUS_M = 300;
const BICING_RADIUS_M = 250;
const NOISE_RADIUS_M = 120;
const TERRACE_RADIUS_M = 75;

function roundMeters(m: number): number {
  return Math.round(m);
}

export function evaluateHuts(
  point: Coordinates,
  env: DatasetEnvelope<HutRecord[]>,
  buildingAddress?: string | null
) {
  const hasParsedBuildingAddress = parseStreetAddress(buildingAddress) !== null;
  const buildingMatchMode: 'address' | 'radius_18m' = hasParsedBuildingAddress
    ? 'address'
    : 'radius_18m';

  if (!env.data) {
    return {
      status: env.status,
      inBuildingCount: 0,
      buildingMatchMode,
      inRadius100mCount: 0,
      totalPlaces100m: 0,
      neighborhoodName: null,
      districtName: null,
      neighborhoodTotalCount: 0,
      pressureLevel: 'unavailable' as const,
      nearest: [] as NearbyHutItem[]
    };
  }

  let inBuildingCount = 0;
  let inRadius100mCount = 0;
  let totalPlaces100m = 0;
  const preview: NearbyHutItem[] = [];
  let closestOverall: { hut: HutRecord; dist: number } | null = null;

  for (const hut of env.data) {
    const dist = haversineMeters(point, { lat: hut.lat, lng: hut.lng });
    if (!closestOverall || dist < closestOverall.dist) {
      closestOverall = { hut, dist };
    }
    const belongsToBuilding = hasParsedBuildingAddress
      ? dist <= BUILDING_ADDRESS_MAX_RADIUS_M && addressesMatchBuilding(buildingAddress, hut.address)
      : dist <= BUILDING_RADIUS_M;
    if (belongsToBuilding) {
      inBuildingCount += 1;
    }
    if (dist <= HUT_RADIUS_M) {
      inRadius100mCount += 1;
      totalPlaces100m += hut.places;
    }
    if (dist <= HUT_PREVIEW_RADIUS_M) {
      preview.push({
        license: hut.license,
        address: hut.address,
        places: hut.places,
        distanceMeters: roundMeters(dist),
        lat: hut.lat,
        lng: hut.lng
      });
    }
  }

  preview.sort((a, b) => a.distanceMeters - b.distanceMeters);
  const neighborhoodName = closestOverall?.hut.neighborhood ?? null;
  const districtName = closestOverall?.hut.district ?? null;
  const neighborhoodTotalCount = neighborhoodName
    ? env.data.filter((h) => h.neighborhood === neighborhoodName).length
    : 0;

  let pressureLevel: 'low' | 'moderate' | 'high' | 'very_high' = 'low';
  if (inRadius100mCount > 25) {
    pressureLevel = 'very_high';
  } else if (inRadius100mCount > 10) {
    pressureLevel = 'high';
  } else if (inRadius100mCount > 2) {
    pressureLevel = 'moderate';
  }

  return {
    status: env.status,
    inBuildingCount,
    buildingMatchMode,
    inRadius100mCount,
    totalPlaces100m,
    neighborhoodName,
    districtName,
    neighborhoodTotalCount,
    pressureLevel,
    nearest: preview.slice(0, 8)
  };
}

export function evaluateObras(point: Coordinates, env: DatasetEnvelope<ObraRecord[]>) {
  if (!env.data) {
    return {
      status: env.status,
      inRadius150mCount: 0,
      inRadius300mCount: 0,
      level: 'unavailable' as const,
      nearby: [] as NearbyObraItem[]
    };
  }

  let inRadius150mCount = 0;
  let inRadius300mCount = 0;
  const nearby: NearbyObraItem[] = [];

  for (const obra of env.data) {
    const dist = haversineMeters(point, { lat: obra.lat, lng: obra.lng });
    if (dist <= OBRA_NEAR_M) {
      inRadius150mCount += 1;
    }
    if (dist <= OBRA_RADIUS_M) {
      inRadius300mCount += 1;
      nearby.push({
        code: obra.code,
        title: obra.title,
        type: obra.type,
        location: obra.location,
        status: obra.status,
        startDate: obra.startDate,
        endDate: obra.endDate,
        url: obra.url,
        distanceMeters: roundMeters(dist),
        lat: obra.lat,
        lng: obra.lng
      });
    }
  }

  nearby.sort((a, b) => a.distanceMeters - b.distanceMeters);
  const level: 'none' | 'low' | 'high' =
    inRadius150mCount >= 2 ? 'high' : inRadius300mCount > 0 ? 'low' : 'none';

  return {
    status: env.status,
    inRadius150mCount,
    inRadius300mCount,
    level,
    nearby: nearby.slice(0, 8)
  };
}

export function evaluateAirQuality(point: Coordinates, env: DatasetEnvelope<AirQualityDataset>) {
  const stations = env.data?.stations;
  if (!stations || stations.length === 0) {
    return {
      status: env.status,
      stationName: null,
      stationDistanceMeters: null,
      level: 'unavailable' as const,
      no2: null,
      pm10: null,
      pm25: null,
      o3: null
    };
  }

  let best = stations[0];
  let bestDist = best ? haversineMeters(point, { lat: best.station.lat, lng: best.station.lng }) : Infinity;

  for (const candidate of stations) {
    const dist = haversineMeters(point, { lat: candidate.station.lat, lng: candidate.station.lng });
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }

  if (!best) {
    return {
      status: 'unavailable' as const,
      stationName: null,
      stationDistanceMeters: null,
      level: 'unavailable' as const,
      no2: null,
      pm10: null,
      pm25: null,
      o3: null
    };
  }

  const { no2, pm10, pm25, o3 } = best.readings;
  const hasMeasurements = Boolean(no2 || pm10 || pm25 || o3);
  let level: 'good' | 'moderate' | 'poor' | 'unavailable' = 'unavailable';

  if (hasMeasurements) {
    const no2Val = no2?.value ?? 0;
    const pm10Val = pm10?.value ?? 0;
    if (no2Val > 40 || pm10Val > 45) {
      level = 'poor';
    } else if (no2Val > 25 || pm10Val > 25) {
      level = 'moderate';
    } else {
      level = 'good';
    }
  }

  return {
    status: env.status,
    stationName: best.station.name,
    stationDistanceMeters: roundMeters(bestDist),
    level,
    no2,
    pm10,
    pm25,
    o3
  };
}

export function evaluateBicing(point: Coordinates, env: DatasetEnvelope<BicingStation[]>) {
  if (!env.data) {
    return {
      status: env.status,
      stationsIn250mCount: 0,
      bikesAvailable250m: 0,
      mechanicalBikes250m: 0,
      ebikes250m: 0,
      docksAvailable250m: 0,
      availabilityLevel: 'unavailable' as const,
      nearestStation: null,
      nearby: [] as NearbyBicingItem[]
    };
  }

  const nearby: NearbyBicingItem[] = [];
  let nearestStation: NearbyBicingItem | null = null;
  let bikesAvailable250m = 0;
  let mechanicalBikes250m = 0;
  let ebikes250m = 0;
  let docksAvailable250m = 0;

  for (const st of env.data) {
    if (!st.inService) {
      continue;
    }
    const dist = roundMeters(haversineMeters(point, { lat: st.lat, lng: st.lng }));
    const item: NearbyBicingItem = {
      id: st.id,
      name: st.name,
      bikesAvailable: st.bikesAvailable,
      mechanicalBikes: st.mechanicalBikes,
      ebikes: st.ebikes,
      docksAvailable: st.docksAvailable,
      distanceMeters: dist,
      lat: st.lat,
      lng: st.lng
    };
    if (!nearestStation || dist < nearestStation.distanceMeters) {
      nearestStation = item;
    }
    if (dist <= BICING_RADIUS_M) {
      nearby.push(item);
      bikesAvailable250m += st.bikesAvailable;
      mechanicalBikes250m += st.mechanicalBikes;
      ebikes250m += st.ebikes;
      docksAvailable250m += st.docksAvailable;
    }
  }

  nearby.sort((a, b) => a.distanceMeters - b.distanceMeters);
  let availabilityLevel: 'high' | 'moderate' | 'low' | 'none' = 'none';
  if (nearby.length > 0 && bikesAvailable250m >= 8) {
    availabilityLevel = 'high';
  } else if (nearby.length > 0 && bikesAvailable250m >= 2) {
    availabilityLevel = 'moderate';
  } else if (nearby.length > 0) {
    availabilityLevel = 'low';
  }

  return {
    status: env.status,
    stationsIn250mCount: nearby.length,
    bikesAvailable250m,
    mechanicalBikes250m,
    ebikes250m,
    docksAvailable250m,
    availabilityLevel,
    nearestStation,
    nearby: nearby.slice(0, 6)
  };
}

function parseUpperDb(rangeText: string | null): number | null {
  if (!rangeText) {
    return null;
  }
  const matches = [...rangeText.matchAll(/(\d+)/g)].map((m) => Number(m[1]));
  if (matches.length === 0) {
    return null;
  }
  return Math.max(...matches);
}

export function evaluateNoiseAndTerraces(point: Coordinates, env: DatasetEnvelope<NoiseTerracesDataset>) {
  if (!env.data) {
    return {
      status: env.status,
      segmentDistanceMeters: null,
      day: null,
      evening: null,
      night: null,
      lden: null,
      nightlife: null,
      noiseLevel: 'unavailable' as const,
      terracesIn75mCount: 0,
      terraceTables75m: 0,
      terraceChairs75m: 0,
      nearbyTerraces: [] as NearbyTerraceItem[]
    };
  }

  let closestSeg: { seg: NoiseSegment; dist: number } | null = null;
  for (const seg of env.data.noiseSegments) {
    const dist = haversineMeters(point, { lat: seg.lat, lng: seg.lng });
    if (dist <= NOISE_RADIUS_M && (!closestSeg || dist < closestSeg.dist)) {
      closestSeg = { seg, dist };
    }
  }

  const nearbyTerraces: NearbyTerraceItem[] = [];
  let terraceTables75m = 0;
  let terraceChairs75m = 0;

  for (const t of env.data.terraces) {
    const dist = haversineMeters(point, { lat: t.lat, lng: t.lng });
    if (dist <= TERRACE_RADIUS_M) {
      terraceTables75m += t.tables;
      terraceChairs75m += t.chairs;
      nearbyTerraces.push({
        address: t.address,
        tables: t.tables,
        chairs: t.chairs,
        distanceMeters: roundMeters(dist),
        lat: t.lat,
        lng: t.lng
      });
    }
  }
  nearbyTerraces.sort((a, b) => a.distanceMeters - b.distanceMeters);

  const nightUpper = parseUpperDb(closestSeg?.seg.night ?? null);
  let noiseLevel: 'quiet' | 'moderate' | 'noisy' | 'very_noisy' | 'unavailable' = 'unavailable';
  if (nightUpper !== null) {
    if (nightUpper >= 65) {
      noiseLevel = 'very_noisy';
    } else if (nightUpper >= 60) {
      noiseLevel = 'noisy';
    } else if (nightUpper >= 55) {
      noiseLevel = 'moderate';
    } else {
      noiseLevel = 'quiet';
    }
  }

  return {
    status: env.status,
    segmentDistanceMeters: closestSeg ? roundMeters(closestSeg.dist) : null,
    day: closestSeg?.seg.day ?? null,
    evening: closestSeg?.seg.evening ?? null,
    night: closestSeg?.seg.night ?? null,
    lden: closestSeg?.seg.lden ?? null,
    nightlife: closestSeg?.seg.nightlife ?? null,
    noiseLevel,
    terracesIn75mCount: nearbyTerraces.length,
    terraceTables75m,
    terraceChairs75m,
    nearbyTerraces: nearbyTerraces.slice(0, 5)
  };
}
