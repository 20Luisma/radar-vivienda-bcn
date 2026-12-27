import type { RadiografiaService } from '../../application/radiografiaService.js';
import { isInsideBarcelona } from '../../domain/geo.js';
import type { RadiografiaResult } from '../../domain/types.js';
import {
  MCP_DISCLAIMER,
  MCP_INSTRUCTIONS,
  MCP_SERVER_INFO,
  MCP_SUPPORTED_PROTOCOLS,
  MCP_TOOLS
} from './tools.js';

export type McpJsonRpcOutcome =
  | { kind: 'notification' }
  | { kind: 'response'; body: Record<string, unknown> };

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

function rpcResult(id: string | number | null, result: unknown): McpJsonRpcOutcome {
  return { kind: 'response', body: { jsonrpc: '2.0', id, result } };
}

function rpcError(id: string | number | null, code: number, message: string): McpJsonRpcOutcome {
  return { kind: 'response', body: { jsonrpc: '2.0', id, error: { code, message } } };
}

function toolOk(data: Record<string, unknown>): Record<string, unknown> {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
    isError: false
  };
}

function toolError(message: string): Record<string, unknown> {
  return {
    content: [{ type: 'text', text: message }],
    isError: true
  };
}

function cleanTextArg(args: Record<string, unknown>, key: string): string | null {
  const val = args[key];
  if (typeof val !== 'string') {
    return null;
  }
  const trimmed = val.trim();
  return trimmed.length >= 2 && trimmed.length <= 120 ? trimmed : null;
}

function summarizeSide(matchedAddress: string, r: RadiografiaResult): Record<string, unknown> {
  return {
    matchedAddress,
    yearBuilt: r.catastro.yearBuilt,
    iteRequired: r.catastro.iteRequired,
    energyScope: r.energy.scope,
    energyConsumptionRating: r.energy.consumptionRating,
    energyEmissionsRating: r.energy.emissionsRating,
    energyPrimaryKwhM2: r.energy.primaryEnergyKwhM2,
    energyPrimaryMinKwhM2: r.energy.primaryEnergyMinKwhM2,
    energyPrimaryMaxKwhM2: r.energy.primaryEnergyMaxKwhM2,
    energyCo2KgM2: r.energy.co2EmissionsKgM2,
    energyValidityStatus: r.energy.validityStatus,
    energyRatingDistribution: r.energy.ratingDistribution,
    rentScope: r.rent.scope,
    rentTerritory: r.rent.territoryName,
    rentPeriod: r.rent.year && r.rent.quarter ? `${r.rent.year}-Q${r.rent.quarter}` : null,
    rentMonthlyEur: r.rent.monthlyEur,
    rentEurPerM2: r.rent.eurPerM2,
    rentYoyMonthlyPct: r.rent.yoyMonthlyPct,
    rentContractsCount: r.rent.contractsCount,
    rentCityAverageEur: r.rent.cityAverageMonthlyEur,
    hutsSharePct: r.catastro.hutsSharePct,
    hutsInBuilding: r.huts.inBuildingCount,
    huts100m: r.huts.inRadius100mCount,
    obras300m: r.obras.inRadius300mCount,
    airLevel: r.airQuality.level,
    bicingBikes250m: r.bicing.bikesAvailable250m,
    nightNoise: r.noise.night,
    noiseLevel: r.noise.noiseLevel,
    terraces75m: r.noise.terracesIn75mCount,
    servicesAccessLevel: r.services.accessLevel,
    nearestTransportMeters: r.services.nearestTransport?.distanceMeters ?? null,
    nearestHealthMeters: r.services.nearestHealth?.distanceMeters ?? null,
    nearestParkMeters: r.services.nearestPark?.distanceMeters ?? null
  };
}

async function runToolCall(
  name: string,
  args: Record<string, unknown>,
  service: RadiografiaService
): Promise<{ unknownTool?: boolean; result: Record<string, unknown> }> {
  if (name === 'buscar_direcciones_barcelona') {
    const query = cleanTextArg(args, 'query');
    if (!query) {
      return { result: toolError('El parámetro "query" debe tener entre 2 y 120 caracteres.') };
    }
    const suggestions = await service.searchAddress(query);
    return { result: toolOk({ query, suggestions, disclaimer: MCP_DISCLAIMER }) };
  }

  if (name === 'analizar_coordenadas_barcelona') {
    const lat = Number(args['lat']);
    const lng = Number(args['lng']);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isInsideBarcelona(lat, lng)) {
      return { result: toolError('Coordenadas inválidas o fuera del término municipal de Barcelona.') };
    }
    const radiografia = await service.getRadiografia({ lat, lng });
    return { result: toolOk({ radiografia, disclaimer: MCP_DISCLAIMER }) };
  }

  if (name === 'analizar_direccion_barcelona') {
    const direccion = cleanTextArg(args, 'direccion');
    if (!direccion) {
      return { result: toolError('El parámetro "direccion" debe tener entre 2 y 120 caracteres.') };
    }
    const matches = await service.searchAddress(direccion);
    const first = matches[0];
    if (!first) {
      return { result: toolError(`No se encontraron resultados en Barcelona para "${direccion}".`) };
    }
    const radiografia = await service.getRadiografia({ lat: first.lat, lng: first.lng });
    return { result: toolOk({ matchedAddress: first.label, radiografia, disclaimer: MCP_DISCLAIMER }) };
  }

  if (name === 'comparar_viviendas_barcelona') {
    const dirA = cleanTextArg(args, 'direccion_a');
    const dirB = cleanTextArg(args, 'direccion_b');
    if (!dirA || !dirB) {
      return { result: toolError('Los parámetros "direccion_a" y "direccion_b" deben tener entre 2 y 120 caracteres.') };
    }
    const [matchesA, matchesB] = await Promise.all([
      service.searchAddress(dirA),
      service.searchAddress(dirB)
    ]);
    const pickA = matchesA[0];
    const pickB = matchesB[0];
    if (!pickA || !pickB) {
      const missing = !pickA ? dirA : dirB;
      return { result: toolError(`No se encontraron resultados en Barcelona para "${missing}".`) };
    }
    const [radA, radB] = await Promise.all([
      service.getRadiografia({ lat: pickA.lat, lng: pickA.lng }),
      service.getRadiografia({ lat: pickB.lat, lng: pickB.lng })
    ]);
    return {
      result: toolOk({
        a: { matchedAddress: pickA.label, radiografia: radA },
        b: { matchedAddress: pickB.label, radiografia: radB },
        comparison: {
          a: summarizeSide(pickA.label, radA),
          b: summarizeSide(pickB.label, radB)
        },
        disclaimer: MCP_DISCLAIMER
      })
    };
  }

  return { unknownTool: true, result: toolError(`Herramienta desconocida: ${name}`) };
}

/** Handles stateless MCP JSON-RPC 2.0 messages for both Streamable HTTP and stdio transports. */
export async function handleMcpJsonRpc(
  message: unknown,
  service: RadiografiaService
): Promise<McpJsonRpcOutcome> {
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    return rpcError(null, -32600, 'Invalid Request');
  }
  const req = message as Partial<JsonRpcRequest>;
  const id = req.id !== undefined ? req.id : null;
  if (req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return rpcError(id, -32600, 'Invalid Request');
  }
  if (req.method.startsWith('notifications/') && req.id === undefined) {
    return { kind: 'notification' };
  }

  const params = req.params && typeof req.params === 'object' ? req.params : {};
  if (req.method === 'initialize') {
    const requested = typeof params['protocolVersion'] === 'string' ? params['protocolVersion'] : '';
    const protocolVersion = MCP_SUPPORTED_PROTOCOLS.includes(
      requested as (typeof MCP_SUPPORTED_PROTOCOLS)[number]
    )
      ? requested
      : MCP_SUPPORTED_PROTOCOLS[0];
    return rpcResult(id, {
      protocolVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: MCP_SERVER_INFO,
      instructions: MCP_INSTRUCTIONS
    });
  }
  if (req.method === 'ping') {
    return rpcResult(id, {});
  }
  if (req.method === 'tools/list') {
    return rpcResult(id, { tools: MCP_TOOLS });
  }
  if (req.method === 'tools/call') {
    const toolName = typeof params['name'] === 'string' ? params['name'] : '';
    const args =
      params['arguments'] && typeof params['arguments'] === 'object' && !Array.isArray(params['arguments'])
        ? (params['arguments'] as Record<string, unknown>)
        : {};
    const outcome = await runToolCall(toolName, args, service);
    if (outcome.unknownTool) {
      return rpcError(id, -32602, `Herramienta desconocida: ${toolName}`);
    }
    return rpcResult(id, outcome.result);
  }
  return rpcError(id, -32601, `Método no soportado: ${req.method}`);
}
