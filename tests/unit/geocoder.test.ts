import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import {
  normalizeBarcelonaQuery,
  parseCartociudadResults,
  parseNominatimResults,
  searchBarcelonaAddresses
} from '../../src/infrastructure/sources/geocoderClient.js';

const logger = new ErrorLogger(path.join(os.tmpdir(), 'radar-geocoder-test-logs'));

describe('infrastructure/geocoderClient', () => {
  it('normalizes Spanish street variants into Barcelona official Catalan naming', () => {
    expect(normalizeBarcelonaQuery('travesera de dalt 126')).toBe('travessera de dalt 126');
    expect(normalizeBarcelonaQuery('Calle Balmes 100')).toBe('carrer Balmes 100');
    expect(normalizeBarcelonaQuery('Plaza Diamant')).toBe('plaça Diamant');
    expect(normalizeBarcelonaQuery('Paseo de Gracia')).toBe('passeig de Gracia');
    expect(normalizeBarcelonaQuery('Avenida Diagonal')).toBe('avinguda Diagonal');
  });

  it('parses CartoCiudad IGN portals inside Barcelona and ignores zero-coord street entries', () => {
    const payload = [
      {
        muniCode: '08019',
        muni: 'Barcelona',
        type: 'callejero',
        address: 'PASEO TRAVESSERA, Barcelona',
        lat: 0,
        lng: 0
      },
      {
        muniCode: '08019',
        muni: 'Barcelona',
        type: 'toponimo',
        address: 'PODOLOGIA TRAVESSERA, Barcelona',
        postalCode: '08012',
        lat: 41.39927,
        lng: 2.15443
      },
      {
        muniCode: '28079',
        muni: 'Madrid',
        type: 'portal',
        address: 'CALLE BALMES 100, Madrid',
        lat: 40.42,
        lng: -3.7
      },
      {
        muniCode: '08019',
        muni: 'Barcelona',
        type: 'portal',
        address: 'CALLE BALMES 100, Barcelona',
        postalCode: '08008',
        lat: 41.39207,
        lng: 2.15916
      },
      {
        muniCode: '08019',
        muni: 'Barcelona',
        type: 'portal',
        address: 'CALLE BALMES 100, Barcelona',
        postalCode: '08008',
        lat: 41.39207,
        lng: 2.15916
      }
    ];

    const parsed = parseCartociudadResults(payload);
    expect(parsed).toEqual([
      {
        label: 'CALLE BALMES 100, Barcelona',
        street: 'CALLE BALMES 100',
        postalCode: '08008',
        lat: 41.39207,
        lng: 2.15916
      }
    ]);
    expect(parseCartociudadResults(null)).toEqual([]);
  });

  it('parses Nominatim results strictly inside Barcelona with clean labels', () => {
    const payload = [
      {
        lat: '41.3621958',
        lon: '2.0807314',
        name: 'Horno Travesera',
        address: {
          road: 'Carrer del Buri',
          city: 'Cornellà de Llobregat'
        }
      },
      {
        lat: '41.41187',
        lon: '2.15896',
        name: 'Travessera de Dalt',
        address: {
          road: 'Travessera de Dalt',
          suburb: 'Gràcia',
          postcode: '08024',
          city: 'Barcelona'
        }
      },
      {
        lat: '41.39207',
        lon: '2.15916',
        address: {
          road: 'Carrer de Balmes',
          house_number: '100',
          postcode: '08008',
          city: 'Barcelona'
        }
      }
    ];

    expect(parseNominatimResults(payload)).toEqual([
      {
        label: 'Travessera de Dalt, Gràcia, Barcelona',
        street: 'Travessera de Dalt',
        postalCode: '08024',
        lat: 41.41187,
        lng: 2.15896
      },
      {
        label: 'Carrer de Balmes 100, Barcelona',
        street: 'Carrer de Balmes 100',
        postalCode: '08008',
        lat: 41.39207,
        lng: 2.15916
      }
    ]);
    expect(parseNominatimResults({})).toEqual([]);
  });

  it('cascades cleanly: ICGC -> CartoCiudad IGN -> Nominatim OSM -> empty array', async () => {
    const icgcOk = vi.fn(async () =>
      new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [2.15916, 41.39207] },
              properties: {
                etiqueta: 'Carrer de Balmes 100, Barcelona',
                nom: 'Carrer de Balmes',
                portal: '100',
                codi_postal: '08008',
                id_municipi: '080193',
                municipi: 'Barcelona'
              }
            }
          ]
        }),
        { status: 200 }
      )
    );
    const res1 = await searchBarcelonaAddresses({
      query: 'Balmes 100',
      timeoutMs: 2000,
      logger,
      fetchImpl: icgcOk as unknown as typeof fetch
    });
    expect(res1).toHaveLength(1);
    expect(icgcOk).toHaveBeenCalledTimes(1);

    const icgcDownCartoOk = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('eines.icgc.cat')) {
        return new Response('HTTP 503', { status: 503 });
      }
      if (url.includes('cartociudad.es')) {
        return new Response(
          JSON.stringify([
            {
              muniCode: '08019',
              muni: 'Barcelona',
              type: 'portal',
              address: 'CALLE BALMES 100, Barcelona',
              postalCode: '08008',
              lat: 41.39207,
              lng: 2.15916
            }
          ]),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected call: ${url}`);
    });
    const res2 = await searchBarcelonaAddresses({
      query: 'Balmes 100',
      timeoutMs: 2000,
      logger,
      fetchImpl: icgcDownCartoOk as unknown as typeof fetch
    });
    expect(res2[0]?.label).toBe('CALLE BALMES 100, Barcelona');
    expect(icgcDownCartoOk).toHaveBeenCalledTimes(2);

    const bothDownNomOk = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('eines.icgc.cat')) {
        return new Response('HTTP 503', { status: 503 });
      }
      if (url.includes('cartociudad.es')) {
        return new Response(
          JSON.stringify([
            {
              muniCode: '08019',
              muni: 'Barcelona',
              type: 'callejero',
              address: 'PASEO TRAVESSERA, Barcelona',
              lat: 0,
              lng: 0
            }
          ]),
          { status: 200 }
        );
      }
      if (url.includes('nominatim.openstreetmap.org')) {
        expect(decodeURIComponent(url)).toContain('travessera');
        return new Response(
          JSON.stringify([
            {
              lat: '41.41187',
              lon: '2.15896',
              address: {
                road: 'Travessera de Dalt',
                city: 'Barcelona',
                postcode: '08024'
              }
            }
          ]),
          { status: 200 }
        );
      }
      return new Response('error', { status: 500 });
    });
    const res3 = await searchBarcelonaAddresses({
      query: 'travesera',
      timeoutMs: 2000,
      logger,
      fetchImpl: bothDownNomOk as unknown as typeof fetch
    });
    expect(res3[0]?.label).toBe('Travessera de Dalt, Barcelona');
    expect(bothDownNomOk).toHaveBeenCalledTimes(3);

    const allDown = vi.fn(async () => new Response('down', { status: 503 }));
    const res4 = await searchBarcelonaAddresses({
      query: 'Balmes',
      timeoutMs: 2000,
      logger,
      fetchImpl: allDown as unknown as typeof fetch
    });
    expect(res4).toEqual([]);
  });
});
