import { haversineMeters } from './geo.js';
import type {
  Coordinates,
  DatasetEnvelope,
  EssentialServicesDataset,
  NearbyServiceItem,
  RadiografiaResult
} from './types.js';

const TRANSPORT_RADIUS_METERS = 500;
const HEALTH_RADIUS_METERS = 750;
const PARKS_RADIUS_METERS = 500;
const WALK_METERS_PER_MIN = 80;

/** Estimates walking time in whole minutes at ~4.8 km/h (80 m/min). */
export function estimateWalkMinutes(distanceMeters: number): number {
  return Math.max(1, Math.round(distanceMeters / WALK_METERS_PER_MIN));
}

function normalizeNameKey(name: string): string {
  return name
    .replace(/\s*-\s*$/, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s*-\s*$/, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toNearbyItem<T extends { name: string; lat: number; lng: number }>(
  point: Coordinates,
  item: T,
  kind: NearbyServiceItem['kind'],
  address: string | null
): NearbyServiceItem {
  const distanceMeters = Math.round(haversineMeters(point, { lat: item.lat, lng: item.lng }));
  return {
    name: item.name,
    kind,
    address,
    distanceMeters,
    walkMinutes: estimateWalkMinutes(distanceMeters)
  };
}

function dedupeByNormalizedName(items: NearbyServiceItem[]): NearbyServiceItem[] {
  const seen = new Set<string>();
  const result: NearbyServiceItem[] = [];
  for (const item of items) {
    const key = normalizeNameKey(item.name);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
  }
  return result;
}

/** Evaluates nearest walking-distance essential services (transport, health, parks). */
export function evaluateEssentialServices(
  point: Coordinates,
  envelope: DatasetEnvelope<EssentialServicesDataset>
): RadiografiaResult['services'] {
  if (envelope.status === 'unavailable' || !envelope.data) {
    return {
      status: 'unavailable',
      accessLevel: 'unavailable',
      transportIn500mCount: 0,
      healthIn750mCount: 0,
      parksIn500mCount: 0,
      nearestTransport: null,
      nearestHealth: null,
      nearestPark: null,
      nearbyTransport: [],
      nearbyHealth: [],
      nearbyParks: []
    };
  }

  const transportsSorted = envelope.data.transports
    .map((stop) => toNearbyItem(point, stop, stop.mode, null))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
  const transportsDeduped = dedupeByNormalizedName(transportsSorted);

  const healthSorted = envelope.data.healthCenters
    .map((center) => toNearbyItem(point, center, center.kind, center.address))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const parksSorted = envelope.data.parks
    .map((park) => toNearbyItem(point, park, 'park', park.address))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const nearestTransport = transportsDeduped[0] ?? null;
  const nearestHealth = healthSorted[0] ?? null;
  const nearestPark = parksSorted[0] ?? null;

  let accessLevel: RadiografiaResult['services']['accessLevel'] = 'moderate';
  if (
    nearestTransport &&
    nearestTransport.distanceMeters <= 400 &&
    ((nearestHealth && nearestHealth.distanceMeters <= HEALTH_RADIUS_METERS) ||
      (nearestPark && nearestPark.distanceMeters <= PARKS_RADIUS_METERS))
  ) {
    accessLevel = 'excellent';
  } else if (
    (nearestTransport && nearestTransport.distanceMeters <= 750) ||
    (nearestPark && nearestPark.distanceMeters <= 600)
  ) {
    accessLevel = 'good';
  }

  return {
    status: envelope.status,
    accessLevel,
    transportIn500mCount: transportsDeduped.filter((item) => item.distanceMeters <= TRANSPORT_RADIUS_METERS).length,
    healthIn750mCount: healthSorted.filter((item) => item.distanceMeters <= HEALTH_RADIUS_METERS).length,
    parksIn500mCount: parksSorted.filter((item) => item.distanceMeters <= PARKS_RADIUS_METERS).length,
    nearestTransport,
    nearestHealth,
    nearestPark,
    nearbyTransport: transportsDeduped.slice(0, 3),
    nearbyHealth: healthSorted.slice(0, 2),
    nearbyParks: parksSorted.slice(0, 2)
  };
}
