import { describe, expect, it } from 'vitest';
import { RadiografiaService } from '../../src/application/radiografiaService.js';
import { ErrorLogger } from '../../src/infrastructure/logger.js';
import { FixtureDataProvider } from '../../src/infrastructure/sources/fixtureProvider.js';
import { handleMcpJsonRpc } from '../../src/interfaces/mcp/handler.js';

function makeService(): RadiografiaService {
  return new RadiografiaService(new FixtureDataProvider(), new ErrorLogger('/tmp/radar-mcp-test-logs'));
}

describe('MCP JSON-RPC handler', () => {
  it('handles initialize, notifications, ping, tools/list and protocol errors', async () => {
    const service = makeService();

    const initOk = await handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
      service
    );
    expect(initOk.kind).toBe('response');
    if (initOk.kind === 'response') {
      const result = initOk.body['result'] as { protocolVersion: string; serverInfo: { name: string } };
      expect(result.protocolVersion).toBe('2024-11-05');
      expect(result.serverInfo.name).toBe('radar-vivienda-bcn');
    }

    const initFallback = await handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2099-01-01' } },
      service
    );
    expect(initFallback.kind).toBe('response');
    if (initFallback.kind === 'response') {
      const result = initFallback.body['result'] as { protocolVersion: string };
      expect(result.protocolVersion).toBe('2025-03-26');
    }

    const notif = await handleMcpJsonRpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, service);
    expect(notif.kind).toBe('notification');

    const ping = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 3, method: 'ping' }, service);
    expect(ping).toEqual({ kind: 'response', body: { jsonrpc: '2.0', id: 3, result: {} } });

    const list = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 4, method: 'tools/list' }, service);
    expect(list.kind).toBe('response');
    if (list.kind === 'response') {
      const result = list.body['result'] as { tools: Array<{ name: string; annotations: { readOnlyHint: boolean } }> };
      expect(result.tools).toHaveLength(4);
      expect(result.tools.every((t) => t.annotations.readOnlyHint)).toBe(true);
    }

    const invalidReq = await handleMcpJsonRpc('bad', service);
    expect(invalidReq.kind).toBe('response');
    if (invalidReq.kind === 'response') {
      expect((invalidReq.body['error'] as { code: number }).code).toBe(-32600);
    }

    const missingMethod = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 5, method: 'resources/list' }, service);
    expect(missingMethod.kind).toBe('response');
    if (missingMethod.kind === 'response') {
      expect((missingMethod.body['error'] as { code: number }).code).toBe(-32601);
    }

    const unknownTool = await handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'nope', arguments: {} } },
      service
    );
    expect(unknownTool.kind).toBe('response');
    if (unknownTool.kind === 'response') {
      expect((unknownTool.body['error'] as { code: number }).code).toBe(-32602);
    }
  });

  it('executes all 4 read-only tools and validates arguments', async () => {
    const service = makeService();

    const search = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'buscar_direcciones_barcelona', arguments: { query: 'Balmes' } }
      },
      service
    );
    expect(search.kind).toBe('response');
    if (search.kind === 'response') {
      const res = search.body['result'] as {
        isError: boolean;
        structuredContent: { suggestions: unknown[]; disclaimer: string };
      };
      expect(res.isError).toBe(false);
      expect(res.structuredContent.suggestions.length).toBeGreaterThan(0);
      expect(res.structuredContent.disclaimer).toContain('Ayuntamiento de Barcelona');
    }

    const byCoords = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'analizar_coordenadas_barcelona', arguments: { lat: 41.39207, lng: 2.15916 } }
      },
      service
    );
    if (byCoords.kind === 'response') {
      const res = byCoords.body['result'] as { isError: boolean };
      expect(res.isError).toBe(false);
    }

    const byDir = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'analizar_direccion_barcelona', arguments: { direccion: 'Balmes' } }
      },
      service
    );
    if (byDir.kind === 'response') {
      const res = byDir.body['result'] as {
        isError: boolean;
        structuredContent: { matchedAddress: string };
      };
      expect(res.isError).toBe(false);
      expect(res.structuredContent.matchedAddress).toContain('Balmes');
    }

    const compare = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 13,
        method: 'tools/call',
        params: {
          name: 'comparar_viviendas_barcelona',
          arguments: { direccion_a: 'Balmes', direccion_b: 'Sant Pau' }
        }
      },
      service
    );
    if (compare.kind === 'response') {
      const res = compare.body['result'] as {
        isError: boolean;
        structuredContent: {
          comparison: {
            a: { yearBuilt: number; rentMonthlyEur: number; rentEurPerM2: number };
            b: { yearBuilt: number; rentMonthlyEur: number; rentEurPerM2: number };
          };
        };
      };
      expect(res.isError).toBe(false);
      expect(res.structuredContent.comparison.a.yearBuilt).toBe(1924);
      expect(res.structuredContent.comparison.b.yearBuilt).toBe(1924);
      expect(res.structuredContent.comparison.a.rentMonthlyEur).toBe(1365.4);
      expect(res.structuredContent.comparison.a.rentEurPerM2).toBe(18.85);
      expect(res.structuredContent.comparison.b.rentMonthlyEur).toBe(1042.1);
    }

    // Error cases
    const shortQ = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 14,
        method: 'tools/call',
        params: { name: 'buscar_direcciones_barcelona', arguments: { query: 'a' } }
      },
      service
    );
    if (shortQ.kind === 'response') {
      expect((shortQ.body['result'] as { isError: boolean }).isError).toBe(true);
    }

    const badCoords = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 15,
        method: 'tools/call',
        params: { name: 'analizar_coordenadas_barcelona', arguments: { lat: 40.4, lng: -3.7 } }
      },
      service
    );
    if (badCoords.kind === 'response') {
      expect((badCoords.body['result'] as { isError: boolean }).isError).toBe(true);
    }

    const notFoundDir = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 16,
        method: 'tools/call',
        params: { name: 'analizar_direccion_barcelona', arguments: { direccion: 'NoExisteXYZ' } }
      },
      service
    );
    if (notFoundDir.kind === 'response') {
      expect((notFoundDir.body['result'] as { isError: boolean }).isError).toBe(true);
    }

    const notFoundCompare = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 17,
        method: 'tools/call',
        params: {
          name: 'comparar_viviendas_barcelona',
          arguments: { direccion_a: 'Balmes', direccion_b: 'NoExisteXYZ' }
        }
      },
      service
    );
    if (notFoundCompare.kind === 'response') {
      expect((notFoundCompare.body['result'] as { isError: boolean }).isError).toBe(true);
    }
  });
});
