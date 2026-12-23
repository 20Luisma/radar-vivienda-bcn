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

/** Normalizes a transport station name to its base identifier, stripping mode/line prefixes and entrance suffixes. */
export function normalizeTransportStationKey(name: string): string {
  return name
    .replace(/\s*-\s*$/, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s*-\s*$/, '')
    .replace(
      /^(?:metro|fgc|renfe|rodalies|tram(?:via)?|tren\s+aeroport)\s*(?:\([^)]*\))?\s*[-–:]\s*/i,
      ''
    )
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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
    walkMinutes: estimateWalkMinutes(distanceMeters),
    lat: item.lat,
    lng: item.lng
  };
}

const TRANSPORT_PREFIX_RE =
  /^(?:metro|fgc|renfe|rodalies|tram(?:via)?|tren\s+aeroport)\s*(?:\([^)]*\))?\s*[-–:]/i;
const TRANSPORT_LINE_PREFIX_RE =
  /^(?:metro|fgc|renfe|rodalies|tram(?:via)?|tren\s+aeroport)\s*\([^)]*\)\s*[-–:]/i;

function isMoreInformativeName(candidate: string, current: string): boolean {
  const candHasLine = TRANSPORT_LINE_PREFIX_RE.test(candidate);
  const currHasLine = TRANSPORT_LINE_PREFIX_RE.test(current);
  if (candHasLine !== currHasLine) {
    return candHasLine;
  }
  const candHasPrefix = TRANSPORT_PREFIX_RE.test(candidate);
  const currHasPrefix = TRANSPORT_PREFIX_RE.test(current);
  if (candHasPrefix !== currHasPrefix) {
    return candHasPrefix;
  }
  return false;
}

function dedupeTransportStations(items: NearbyServiceItem[]): NearbyServiceItem[] {
  const byKey = new Map<string, NearbyServiceItem>();
  const result: NearbyServiceItem[] = [];
  for (const item of items) {
    const key = normalizeTransportStationKey(item.name);
    const existing = byKey.get(key);
    if (existing) {
      if (isMoreInformativeName(item.name, existing.name)) {
        existing.name = item.name;
      }
      continue;
    }
    const copy: NearbyServiceItem = { ...item };
    byKey.set(key, copy);
    result.push(copy);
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
  const transportsDeduped = dedupeTransportStations(transportsSorted);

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

  const nearestCap = healthSorted.find((item) => item.kind === 'cap') ?? null;
  const nearestCuap = healthSorted.find((item) => item.kind === 'cuap') ?? null;
  const nearbyHealth: NearbyServiceItem[] = [nearestCap, nearestCuap]
    .filter((item): item is NearbyServiceItem => item !== null)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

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
    nearbyHealth,
    nearbyParks: parksSorted.slice(0, 2)
  };
}
