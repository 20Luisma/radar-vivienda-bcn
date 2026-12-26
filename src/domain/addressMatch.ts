export interface NormalizedStreetAddress {
  streetKey: string;
  minNum: number;
  maxNum: number;
}

const STREET_TYPE_PREFIX_RE =
  /^(?:CARRER|CALLE|CL|C|AVINGUDA|AVENIDA|AV|PASSEIG|PASEO|PG|PS|PLACA|PLAZA|PL|PZ|RAMBLA|RB|TRAVESSERA|TRAVESERA|TR|RONDA|RD|GRAN\s+VIA|GV|VIA|PASSATGE|PASAJE|PJ|CAMI|CAMINO|CM|JARDINS|PARC)\s+/;

const STOP_WORDS = new Set(['DE', 'DEL', 'DELS', 'LA', 'LAS', 'LE', 'LES', 'EL', 'ELS', 'D', 'L']);

const MUNICIPALITY_SUFFIX_RE = /(?:,|\s)+BARCELONA(?:\s*\(\s*BARCELONA\s*\))?\s*$/;

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normalizes Barcelona street addresses from Catastro ("CL BALMES 100 BARCELONA (BARCELONA)")
 * and Open Data BCN ("Carrer de Balmes, 100") into a comparable street key and portal range.
 */
export function parseStreetAddress(raw: string | null | undefined): NormalizedStreetAddress | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const cleaned = stripAccents(raw)
    .toUpperCase()
    .replace(MUNICIPALITY_SUFFIX_RE, '')
    .replace(/['’`]/g, ' ')
    .replace(/[.,;/()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return null;
  }

  const numMatch = /^(.*?)\s+(\d{1,4})(?:\s*-\s*(\d{1,4}))?[A-Z]?$/.exec(cleaned);
  if (!numMatch) {
    return null;
  }

  const rawStreet = (numMatch[1] ?? '').trim().replace(STREET_TYPE_PREFIX_RE, '').trim();
  const n1 = Number(numMatch[2]);
  const n2 = numMatch[3] ? Number(numMatch[3]) : n1;
  if (!rawStreet || !Number.isInteger(n1) || n1 <= 0 || !Number.isInteger(n2) || n2 <= 0) {
    return null;
  }

  const tokens = rawStreet
    .split(' ')
    .map((tok) => tok.trim())
    .filter((tok) => tok.length > 0 && !STOP_WORDS.has(tok));

  if (tokens.length === 0) {
    return null;
  }

  return {
    streetKey: tokens.join(' '),
    minNum: Math.min(n1, n2),
    maxNum: Math.max(n1, n2)
  };
}

function numberRangesMatch(a: NormalizedStreetAddress, b: NormalizedStreetAddress): boolean {
  if (a.minNum > b.maxNum || b.minNum > a.maxNum) {
    return false;
  }
  // In Barcelona, same-side building ranges (e.g. 98-100) keep parity.
  if (a.minNum < a.maxNum && a.minNum % 2 === a.maxNum % 2 && b.minNum === b.maxNum) {
    return b.minNum % 2 === a.minNum % 2;
  }
  if (b.minNum < b.maxNum && b.minNum % 2 === b.maxNum % 2 && a.minNum === a.maxNum) {
    return a.minNum % 2 === b.minNum % 2;
  }
  return true;
}

/** Returns true when two addresses resolve to the same normalized street and overlapping portal number. */
export function addressesMatchBuilding(
  targetAddress: string | null | undefined,
  candidateAddress: string | null | undefined
): boolean {
  const target = parseStreetAddress(targetAddress);
  const candidate = parseStreetAddress(candidateAddress);
  if (!target || !candidate) {
    return false;
  }
  return target.streetKey === candidate.streetKey && numberRangesMatch(target, candidate);
}
