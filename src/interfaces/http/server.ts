import { access } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import path from 'node:path';
import type { RadiografiaService } from '../../application/radiografiaService.js';
import type { AppConfig } from '../../infrastructure/config.js';
import type { ErrorLogger } from '../../infrastructure/logger.js';
import { handleMcpHttpRequest } from '../mcp/httpHandler.js';
import {
  applySecurityHeaders,
  getClientIp,
  parseCoordinatesParams,
  parseSearchQuery,
  RateLimiter
} from './security.js';
import { tryServeStaticFile, type StaticRoots } from './staticFiles.js';

export interface HttpServerOptions {
  service: RadiografiaService;
  config: AppConfig;
  logger: ErrorLogger;
  rateLimiter?: RateLimiter;
  staticRoots?: StaticRoots;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown, method = 'GET'): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (method === 'HEAD') {
    res.end();
    return;
  }
  res.end(JSON.stringify(body));
}

function sendHtmlNotFound(res: ServerResponse, method = 'GET'): void {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (method === 'HEAD') {
    res.end();
    return;
  }
  res.end(
    '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>404 — Radar Vivienda BCN</title></head><body><h1>404 — Recurso no encontrado</h1><p><a href="/">Volver al mapa</a></p></body></html>'
  );
}

async function handleApiRoute(
  url: URL,
  req: IncomingMessage,
  res: ServerResponse,
  service: RadiografiaService,
  config: AppConfig,
  rateLimiter: RateLimiter,
  staticRoots: StaticRoots
): Promise<void> {
  const method = req.method ?? 'GET';

  if (url.pathname === '/api/health') {
    const uptimeSeconds = Math.round(process.uptime());
    try {
      await access(path.join(staticRoots.publicDir, 'index.html'));
      sendJson(
        res,
        200,
        {
          status: 'ok',
          service: 'radar-vivienda-bcn',
          mode: config.offlineFixtures ? 'fixtures' : 'live',
          uptimeSeconds,
          timestamp: new Date().toISOString()
        },
        method
      );
    } catch {
      sendJson(
        res,
        503,
        {
          status: 'degraded',
          service: 'radar-vivienda-bcn',
          error: 'public_assets_unavailable',
          uptimeSeconds,
          timestamp: new Date().toISOString()
        },
        method
      );
    }
    return;
  }

  const limit = rateLimiter.consume(getClientIp(req));
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    sendJson(
      res,
      429,
      { error: 'rate_limited', message: 'Demasiadas solicitudes. Intente nuevamente en unos segundos.' },
      method
    );
    return;
  }

  if (url.pathname === '/api/radiografia') {
    const coords = parseCoordinatesParams(url.searchParams);
    if (!coords) {
      sendJson(
        res,
        400,
        {
          error: 'invalid_coordinates',
          message: 'Coordenadas inválidas o fuera del término municipal de Barcelona.'
        },
        method
      );
      return;
    }
    const result = await service.getRadiografia(coords);
    sendJson(res, 200, result, method);
    return;
  }

  if (url.pathname === '/api/search') {
    const query = parseSearchQuery(url.searchParams);
    if (!query) {
      sendJson(
        res,
        400,
        { error: 'invalid_query', message: 'La búsqueda debe tener entre 2 y 120 caracteres.' },
        method
      );
      return;
    }
    const suggestions = await service.searchAddress(query);
    sendJson(res, 200, { query, suggestions }, method);
    return;
  }

  sendJson(res, 404, { error: 'not_found', message: 'Endpoint no encontrado.' }, method);
}

/** Creates and configures the native Node HTTP server without listening yet. */
export function createHttpServer(options: HttpServerOptions): Server {
  const rateLimiter = options.rateLimiter ?? new RateLimiter(60, 60_000);
  const staticRoots: StaticRoots = options.staticRoots ?? {
    publicDir: path.resolve(process.cwd(), 'public'),
    leafletDir: path.resolve(process.cwd(), 'node_modules/leaflet/dist')
  };

  return createServer(async (req, res) => {
    applySecurityHeaders(res);
    const method = req.method ?? 'GET';

    try {
      let url: URL;
      try {
        url = new URL(req.url ?? '/', 'http://127.0.0.1');
      } catch {
        sendJson(res, 400, { error: 'invalid_url', message: 'URL de solicitud no válida.' }, method);
        return;
      }
      if (url.pathname === '/mcp' || url.pathname === '/mcp/') {
        await handleMcpHttpRequest(req, res, options.service, rateLimiter);
        return;
      }

      if (method !== 'GET' && method !== 'HEAD') {
        sendJson(res, 405, { error: 'method_not_allowed', message: 'Solo se admiten GET y HEAD.' });
        return;
      }

      if (url.pathname.startsWith('/api/')) {
        await handleApiRoute(url, req, res, options.service, options.config, rateLimiter, staticRoots);
        return;
      }

      const served = await tryServeStaticFile(url.pathname, method, staticRoots, res);
      if (!served) {
        sendHtmlNotFound(res, method);
      }
    } catch (err) {
      options.logger.error('http_request_unhandled_error', err, { url: req.url ?? '' });
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'internal_error', message: 'Error interno del servidor.' });
      } else {
        res.end();
      }
    }
  });
}
