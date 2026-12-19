import type { IncomingMessage, ServerResponse } from 'node:http';
import type { RadiografiaService } from '../../application/radiografiaService.js';
import { getClientIp, type RateLimiter } from '../http/security.js';
import { handleMcpJsonRpc } from './handler.js';
import { MCP_DISCLAIMER, MCP_SERVER_INFO, MCP_TOOLS } from './tools.js';

const MAX_BODY_BYTES = 32_768;

function applyMcpCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version');
}

function writeJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readBodyWithLimit(req: IncomingMessage, maxBytes: number): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let oversized = false;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        oversized = true;
        chunks.length = 0;
        return;
      }
      if (!oversized) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      resolve(oversized ? null : Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

/** Handles stateless MCP Streamable HTTP requests at /mcp (OPTIONS, GET discovery, POST JSON-RPC). */
export async function handleMcpHttpRequest(
  req: IncomingMessage,
  res: ServerResponse,
  service: RadiografiaService,
  rateLimiter: RateLimiter
): Promise<void> {
  applyMcpCorsHeaders(res);
  const method = req.method ?? 'GET';

  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (method === 'GET' || method === 'HEAD') {
    const discovery = {
      server: MCP_SERVER_INFO,
      transport: 'streamable-http',
      stateless: true,
      auth: 'none',
      endpoint: '/mcp',
      tools: MCP_TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description })),
      disclaimer: MCP_DISCLAIMER,
      repository: 'https://github.com/20Luisma/radar-vivienda-bcn'
    };
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.end(JSON.stringify(discovery));
    return;
  }

  if (method !== 'POST') {
    writeJson(res, 405, { error: 'method_not_allowed', message: 'Solo se admiten GET, POST y OPTIONS en /mcp.' });
    return;
  }

  const limit = rateLimiter.consume(getClientIp(req));
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    writeJson(res, 429, { error: 'rate_limited', message: 'Demasiadas solicitudes. Intente nuevamente en unos segundos.' });
    return;
  }

  const rawBody = await readBodyWithLimit(req, MAX_BODY_BYTES);
  if (rawBody === null) {
    writeJson(res, 413, { error: 'payload_too_large', message: 'Cuerpo JSON demasiado grande (máximo 32 KB).' });
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    writeJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }

  const outcome = await handleMcpJsonRpc(parsed, service);
  if (outcome.kind === 'notification') {
    res.statusCode = 202;
    res.end();
    return;
  }

  writeJson(res, 200, outcome.body);
}
