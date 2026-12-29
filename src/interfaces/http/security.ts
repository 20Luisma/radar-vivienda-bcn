import type { IncomingMessage, ServerResponse } from 'node:http';
import { isInsideBarcelona } from '../../domain/geo.js';
import type { Coordinates } from '../../domain/types.js';

const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: https://*.tile.openstreetmap.org",
  "connect-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'"
].join('; ');

/** Applies HTTP security headers (OWASP / ITV Station 4 baseline). */
export function applySecurityHeaders(res: ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
  res.setHeader('Content-Security-Policy', CSP_POLICY);
}

function readHeaderValue(req: IncomingMessage, name: string): string {
  const raw = req.headers[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Extracts client IP safely behind a reverse proxy.
 * Prefers `X-Real-IP` and falls back to the last entry of `X-Forwarded-For`
 * (appended by the trusted proxy), never the client-spoofable first entry.
 */
export function getClientIp(req: IncomingMessage): string {
  const realIp = readHeaderValue(req, 'x-real-ip');
  if (realIp.length > 0) {
    return realIp;
  }
  const forwarded = req.headers['x-forwarded-for'];
  const rawList = Array.isArray(forwarded) ? forwarded.join(',') : forwarded;
  if (typeof rawList === 'string' && rawList.length > 0) {
    const hops = rawList
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    const lastHop = hops[hops.length - 1];
    if (lastHop) {
      return lastHop;
    }
  }
  return req.socket.remoteAddress ?? 'unknown';
}

interface Bucket {
  count: number;
  resetAtMs: number;
}

/** Fixed-window in-memory IP rate limiter for public API routes. */
export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly maxRequests = 60,
    private readonly windowMs = 60_000
  ) {}

  consume(key: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const existing = this.buckets.get(key);
    if (!existing || nowMs >= existing.resetAtMs) {
      if (this.buckets.size > 5000) {
        this.buckets.clear();
      }
      this.buckets.set(key, { count: 1, resetAtMs: nowMs + this.windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }

    if (existing.count >= this.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000));
      return { allowed: false, retryAfterSec };
    }

    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  }
}

/** Parses and validates lat/lng query parameters within Barcelona's bounds. */
export function parseCoordinatesParams(params: URLSearchParams): Coordinates | null {
  const rawLat = params.get('lat');
  const rawLng = params.get('lng');
  if (rawLat === null || rawLng === null || rawLat.trim() === '' || rawLng.trim() === '') {
    return null;
  }
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!isInsideBarcelona(lat, lng)) {
    return null;
  }
  return { lat, lng };
}

/** Validates address search query string (2..120 chars). */
export function parseSearchQuery(params: URLSearchParams): string | null {
  const q = params.get('q')?.trim() ?? '';
  if (q.length < 2 || q.length > 120) {
    return null;
  }
  return q;
}
