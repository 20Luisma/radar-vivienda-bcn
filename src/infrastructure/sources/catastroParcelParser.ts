export interface CatastroParcelMatch {
  pc1: string;
  pc2: string;
  cadastralRef: string;
  address: string;
  distanceMeters: number;
}

interface RawParcelRef {
  pc?: { pc1?: string; pc2?: string };
  ldt?: string;
  dis?: string | number;
}

interface RawCoordPayload {
  Consulta_RCCOOR_DistanciaResult?: {
    control?: { cuerr?: number };
    coordenadas_distancias?: {
      coordd?: Array<{ lpcd?: RawParcelRef[] | RawParcelRef }> | { lpcd?: RawParcelRef[] | RawParcelRef };
    };
  };
}

const DEFAULT_MAX_PARCEL_DISTANCE_M = 35;

export function toArray<T>(value: T[] | T | undefined): T[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

export function buildCatastroSedeUrl(pc1: string, pc2: string): string {
  return `https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx?del=8&muni=900&rc1=${encodeURIComponent(pc1)}&rc2=${encodeURIComponent(pc2)}`;
}

function toParcelMatch(candidate: RawParcelRef, maxDistanceMeters: number): CatastroParcelMatch | null {
  const pc1 = String(candidate.pc?.pc1 ?? '').trim();
  const pc2 = String(candidate.pc?.pc2 ?? '').trim();
  const dis = Number(candidate.dis ?? Infinity);
  if (!pc1 || !pc2 || !Number.isFinite(dis) || dis > maxDistanceMeters) {
    return null;
  }
  return {
    pc1,
    pc2,
    cadastralRef: `${pc1}${pc2}`,
    address: String(candidate.ldt ?? '').trim(),
    distanceMeters: Math.round(dis)
  };
}

/** Extracts the nearest cadastral parcel within maxDistanceMeters from RCCOOR_Distancia JSON. */
export function parseCatastroNearestParcel(
  payload: unknown,
  maxDistanceMeters = DEFAULT_MAX_PARCEL_DISTANCE_M
): CatastroParcelMatch | null {
  const root = (payload as RawCoordPayload | null)?.Consulta_RCCOOR_DistanciaResult;
  if (!root || (root.control?.cuerr ?? 0) > 0) {
    return null;
  }
  let best: CatastroParcelMatch | null = null;
  for (const coord of toArray(root.coordenadas_distancias?.coordd)) {
    for (const candidate of toArray(coord.lpcd)) {
      const match = toParcelMatch(candidate, maxDistanceMeters);
      if (match && (!best || match.distanceMeters < best.distanceMeters)) {
        best = match;
      }
    }
  }
  return best;
}
