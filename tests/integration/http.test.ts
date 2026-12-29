import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RadiografiaService } from '../../src/application/radiografiaService.js';
import { loadConfig } from '../../src/infrastructure/config.js';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import { FixtureDataProvider } from '../../src/infrastructure/sources/fixtureProvider.js';
import type { DataProvider } from '../../src/infrastructure/sources/liveProvider.js';
import { RateLimiter } from '../../src/interfaces/http/security.js';
import { createHttpServer } from '../../src/interfaces/http/server.js';

const servers: Array<{ close: (cb: () => void) => void }> = [];

async function startTestServer(provider: DataProvider, maxRequests = 50) {
  const config = loadConfig({ OFFLINE_FIXTURES: 'true' });
  const logger = new ErrorLogger('/tmp/radar-test-logs');
  const service = new RadiografiaService(provider, logger);
  const server = createHttpServer({
    service,
    config,
    logger,
    rateLimiter: new RateLimiter(maxRequests, 60_000),
    staticRoots: {
      publicDir: path.resolve(process.cwd(), 'public'),
      leafletDir: path.resolve(process.cwd(), 'node_modules/leaflet/dist')
    }
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  servers.push(server);
  const addr = server.address() as AddressInfo;
  return `http://127.0.0.1:${addr.port}`;
}

afterEach(async () => {
  while (servers.length > 0) {
    const s = servers.pop();
    if (s) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  }
});

describe('HTTP API and security integration', () => {
  it('serves /api/health, /api/radiografia, /api/search and security headers', async () => {
    const baseUrl = await startTestServer(new FixtureDataProvider());

    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    expect(health.headers.get('x-content-type-options')).toBe('nosniff');
    expect(health.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(health.headers.get('content-security-policy')).toContain("default-src 'self'");

    const rad = await fetch(`${baseUrl}/api/radiografia?lat=41.39207&lng=2.15916`);
    expect(rad.status).toBe(200);
    const body = (await rad.json()) as { huts: { inRadius100mCount: number }; sources: unknown[] };
    expect(body.huts.inRadius100mCount).toBeGreaterThanOrEqual(1);
    expect(body.sources).toHaveLength(9);

    const search = await fetch(`${baseUrl}/api/search?q=Balmes`);
    expect(search.status).toBe(200);
    const searchBody = (await search.json()) as { suggestions: Array<{ label: string }> };
    expect(searchBody.suggestions.length).toBeGreaterThan(0);
  });

  it('validates coordinates, search query, blocks traversal and rejects non-GET methods', async () => {
    const baseUrl = await startTestServer(new FixtureDataProvider());

    const outside = await fetch(`${baseUrl}/api/radiografia?lat=40.4168&lng=-3.7038`);
    expect(outside.status).toBe(400);

    const badNum = await fetch(`${baseUrl}/api/radiografia?lat=abc&lng=2.15`);
    expect(badNum.status).toBe(400);

    const shortQ = await fetch(`${baseUrl}/api/search?q=a`);
    expect(shortQ.status).toBe(400);

    const postResp = await fetch(`${baseUrl}/api/radiografia`, { method: 'POST' });
    expect(postResp.status).toBe(405);

    const traversal = await fetch(`${baseUrl}/../.env`);
    expect(traversal.status).toBe(404);

    const dotfile = await fetch(`${baseUrl}/.env`);
    expect(dotfile.status).toBe(404);

    const indexHtml = await fetch(`${baseUrl}/`);
    expect(indexHtml.status).toBe(200);
    expect(indexHtml.headers.get('content-type')).toContain('text/html');

    const headIndex = await fetch(`${baseUrl}/`, { method: 'HEAD' });
    expect(headIndex.status).toBe(200);

    const llmsTxt = await fetch(`${baseUrl}/llms.txt`);
    expect(llmsTxt.status).toBe(200);
    expect(llmsTxt.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    const llmsBody = await llmsTxt.text();
    expect(llmsBody).toContain('Radar Vivienda BCN');
    expect(llmsBody).toContain('/mcp');

    const leafletJs = await fetch(`${baseUrl}/vendor/leaflet/leaflet.js`);
    expect(leafletJs.status).toBe(200);
    expect(leafletJs.headers.get('cache-control')).toContain('86400');

    const missingApi = await fetch(`${baseUrl}/api/nope`);
    expect(missingApi.status).toBe(404);

    const missingFile = await fetch(`${baseUrl}/missing.js`);
    expect(missingFile.status).toBe(404);
  });

  it('enforces IP rate limiting (429) and degrades gracefully when a provider rejects', async () => {
    const baseProvider = new FixtureDataProvider();
    const partialFailProvider: DataProvider = {
      getHuts: () => Promise.reject(new Error('huts unavailable')),
      getObras: () => baseProvider.getObras(),
      getAirQuality: () => baseProvider.getAirQuality(),
      getBicing: () => baseProvider.getBicing(),
      getNoiseTerraces: () => baseProvider.getNoiseTerraces(),
      getCatastro: (point) => baseProvider.getCatastro(point),
      getEnergyCertificates: (ref) => baseProvider.getEnergyCertificates(ref),
      getRent: () => baseProvider.getRent(),
      getServices: () => baseProvider.getServices(),
      searchAddress: (q) => baseProvider.searchAddress(q)
    };

    const baseUrl = await startTestServer(partialFailProvider, 2);

    const first = await fetch(`${baseUrl}/api/radiografia?lat=41.39207&lng=2.15916`);
    expect(first.status).toBe(200);
    const body = (await first.json()) as {
      huts: { status: string; pressureLevel: string };
      obras: { status: string };
    };
    expect(body.huts.status).toBe('unavailable');
    expect(body.huts.pressureLevel).toBe('unavailable');
    expect(body.obras.status).toBe('ok');

    const second = await fetch(`${baseUrl}/api/search?q=Balmes`);
    expect(second.status).toBe(200);

    const third = await fetch(`${baseUrl}/api/search?q=Balmes`);
    expect(third.status).toBe(429);
    expect(third.headers.get('retry-after')).toBeTruthy();
  });

  it('prevents rate-limit bypass via spoofed first X-Forwarded-For hop', async () => {
    const baseUrl = await startTestServer(new FixtureDataProvider(), 2);
    const r1 = await fetch(`${baseUrl}/api/search?q=Balmes`, {
      headers: { 'X-Forwarded-For': '192.0.2.1, 198.51.100.10' }
    });
    const r2 = await fetch(`${baseUrl}/api/search?q=Balmes`, {
      headers: { 'X-Forwarded-For': '192.0.2.2, 198.51.100.10' }
    });
    const r3 = await fetch(`${baseUrl}/api/search?q=Balmes`, {
      headers: { 'X-Forwarded-For': '192.0.2.3, 198.51.100.10' }
    });
    const realIp = await fetch(`${baseUrl}/api/search?q=Balmes`, {
      headers: {
        'X-Real-IP': '203.0.113.50',
        'X-Forwarded-For': '192.0.2.4, 198.51.100.10'
      }
    });
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(realIp.status).toBe(200);
  });

  it('serves stateless MCP endpoint (/mcp) with CORS, discovery, JSON-RPC and limits', async () => {
    const baseUrl = await startTestServer(new FixtureDataProvider(), 20);

    const cors = await fetch(`${baseUrl}/mcp`, { method: 'OPTIONS' });
    expect(cors.status).toBe(204);
    expect(cors.headers.get('access-control-allow-origin')).toBe('*');

    const discovery = await fetch(`${baseUrl}/mcp`);
    expect(discovery.status).toBe(200);
    const meta = (await discovery.json()) as { transport: string; tools: unknown[] };
    expect(meta.transport).toBe('streamable-http');
    expect(meta.tools).toHaveLength(4);

    const putRes = await fetch(`${baseUrl}/mcp`, { method: 'PUT' });
    expect(putRes.status).toBe(405);

    const notifRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })
    });
    expect(notifRes.status).toBe(202);

    const badJson = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-json'
    });
    expect(badJson.status).toBe(400);
    const badBody = (await badJson.json()) as { error: { code: number } };
    expect(badBody.error.code).toBe(-32700);

    const oversized = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', pad: 'x'.repeat(35_000) })
    });
    expect(oversized.status).toBe(413);

    const callRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: { name: 'comparar_viviendas_barcelona', arguments: { direccion_a: 'Balmes', direccion_b: 'Sant Pau' } }
      })
    });
    expect(callRes.status).toBe(200);
    const callBody = (await callRes.json()) as { result: { isError: boolean } };
    expect(callBody.result.isError).toBe(false);
  });

  it('returns 400 on malformed raw URLs and ignores invalid Host headers', async () => {
    const baseUrl = await startTestServer(new FixtureDataProvider());
    const port = Number(new URL(baseUrl).port);

    const badUrlStatus = await new Promise<number>((resolveStatus, reject) => {
      const req = http.request({ host: '127.0.0.1', port, method: 'GET', path: '//[' }, (res) => {
        res.resume();
        res.on('end', () => resolveStatus(res.statusCode ?? 0));
      });
      req.on('error', reject);
      req.end();
    });
    expect(badUrlStatus).toBe(400);

    const badHostStatus = await new Promise<number>((resolveStatus, reject) => {
      const req = http.request(
        { host: '127.0.0.1', port, method: 'GET', path: '/api/health', headers: { Host: 'bad host:99999' } },
        (res) => {
          res.resume();
          res.on('end', () => resolveStatus(res.statusCode ?? 0));
        }
      );
      req.on('error', reject);
      req.end();
    });
    expect(badHostStatus).toBe(200);
  });
});
