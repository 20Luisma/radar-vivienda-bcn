import { isInsideBarcelona } from '../../domain/geo.js';
import type { SearchSuggestion } from '../../domain/types.js';
import { fetchJson, type FetchImpl } from '../httpFetch.js';
import type { ErrorLogger } from '../logger.js';
import { OFFICIAL_URLS } from './catalog.js';

interface IcgcFeatureCollection {
  features?: Array<{
    geometry?: {
      coordinates?: [number, number];
    };
    properties?: {
      etiqueta?: string;
      nom?: string;
      portal?: string;
      codi_postal?: string;
      id_municipi?: string;
      municipi?: string;
    };
  }>;
}

export function parseIcgcResults(payload: IcgcFeatureCollection): SearchSuggestion[] {
  const features = payload.features ?? [];
  const results: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (const feat of features) {
    const coords = feat.geometry?.coordinates;
    const props = feat.properties;
    if (!coords || !props) {
      continue;
    }
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    const isBcn =
      props.id_municipi === '080193' || props.municipi?.trim().toLowerCase() === 'barcelona';

    if (!isBcn || !isInsideBarcelona(lat, lng)) {
      continue;
    }

    const label = (props.etiqueta ?? [props.nom, props.portal, 'Barcelona'].filter(Boolean).join(' ')).trim();
    if (!label || seen.has(label)) {
      continue;
    }
    seen.add(label);

    results.push({
      label,
      street: [props.nom, props.portal].filter(Boolean).join(' ').trim() || label,
      postalCode: props.codi_postal?.trim() || null,
      lat,
      lng
    });

    if (results.length >= 6) {
      break;
    }
  }

  return results;
}

export async function searchBarcelonaAddresses(params: {
  query: string;
  timeoutMs: number;
  logger: ErrorLogger;
  fetchImpl?: FetchImpl;
}): Promise<SearchSuggestion[]> {
  const url = `${OFFICIAL_URLS.icgcGeocoder}?text=${encodeURIComponent(params.query)}&municipi=Barcelona&layers=address&size=10`;
  try {
    const payload = await fetchJson<IcgcFeatureCollection>(url, params.timeoutMs, params.fetchImpl);
    return parseIcgcResults(payload);
  } catch (err) {
    params.logger.error('geocoder_search_failed', err, { query: params.query });
    return [];
  }
}
