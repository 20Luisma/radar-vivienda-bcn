import { isInsideBarcelona } from '../../domain/geo.js';
import type { SearchSuggestion } from '../../domain/types.js';

export interface IcgcFeatureCollection {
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

interface CartociudadCandidate {
  muniCode?: string;
  muni?: string;
  type?: string;
  address?: string;
  postalCode?: string | null;
  lat?: number;
  lng?: number;
}

interface NominatimItem {
  lat?: string;
  lon?: string;
  name?: string;
  address?: {
    road?: string;
    house_number?: string;
    postcode?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    municipality?: string;
  };
}

const MAX_SUGGESTIONS = 6;

function cleanText(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function pushUniqueSuggestion(
  results: SearchSuggestion[],
  seen: Set<string>,
  suggestion: SearchSuggestion
): void {
  if (!suggestion.label || seen.has(suggestion.label) || results.length >= MAX_SUGGESTIONS) {
    return;
  }
  seen.add(suggestion.label);
  results.push(suggestion);
}

/** Normalizes common Spanish street terms into Barcelona's official Catalan naming. */
export function normalizeBarcelonaQuery(query: string): string {
  return query
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\btravesera\b/gi, 'travessera')
    .replace(/\bplaza\b/gi, 'plaça')
    .replace(/\bpaseo\b/gi, 'passeig')
    .replace(/\bcalle\b/gi, 'carrer')
    .replace(/\bavenida\b/gi, 'avinguda');
}

export function parseIcgcResults(payload: IcgcFeatureCollection): SearchSuggestion[] {
  const results: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (const feat of payload.features ?? []) {
    const coords = feat.geometry?.coordinates;
    const props = feat.properties;
    if (!coords || !props) {
      continue;
    }
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    const isBcn =
      props.id_municipi === '080193' || cleanText(props.municipi).toLowerCase() === 'barcelona';
    if (!isBcn || !isInsideBarcelona(lat, lng)) {
      continue;
    }

    const streetParts = [props.nom, props.portal].filter(Boolean).join(' ').trim();
    const label = cleanText(props.etiqueta ?? [props.nom, props.portal, 'Barcelona'].filter(Boolean).join(' '));
    pushUniqueSuggestion(results, seen, {
      label,
      street: streetParts || label,
      postalCode: cleanText(props.codi_postal) || null,
      lat,
      lng
    });
  }

  return results;
}

export function parseCartociudadResults(payload: unknown): SearchSuggestion[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  const results: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (const raw of payload) {
    const item = raw as CartociudadCandidate;
    const isPortal = cleanText(item.type).toLowerCase() === 'portal';
    const isBcn =
      item.muniCode === '08019' || cleanText(item.muni).toLowerCase() === 'barcelona';
    const lat = Number(item.lat);
    const lng = Number(item.lng);
    if (!isPortal || !isBcn || lat === 0 || lng === 0 || !isInsideBarcelona(lat, lng)) {
      continue;
    }
    const label = cleanText(item.address);
    pushUniqueSuggestion(results, seen, {
      label,
      street: label.replace(/,\s*Barcelona$/i, '').trim() || label,
      postalCode: cleanText(item.postalCode) || null,
      lat,
      lng
    });
  }

  return results;
}

export function parseNominatimResults(payload: unknown): SearchSuggestion[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  const results: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (const raw of payload) {
    const item = raw as NominatimItem;
    const addr = item.address;
    const city = cleanText(addr?.city ?? addr?.municipality).toLowerCase();
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (city !== 'barcelona' || !isInsideBarcelona(lat, lng)) {
      continue;
    }
    const street =
      [cleanText(addr?.road), cleanText(addr?.house_number)].filter(Boolean).join(' ') ||
      cleanText(item.name);
    if (!street) {
      continue;
    }
    const area = cleanText(addr?.suburb ?? addr?.neighbourhood);
    const label =
      area && !street.includes(area) ? `${street}, ${area}, Barcelona` : `${street}, Barcelona`;
    pushUniqueSuggestion(results, seen, {
      label,
      street,
      postalCode: cleanText(addr?.postcode) || null,
      lat,
      lng
    });
  }

  return results;
}
