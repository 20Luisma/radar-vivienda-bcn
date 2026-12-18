import { readFile, stat } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import path from 'node:path';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

export interface StaticRoots {
  publicDir: string;
  leafletDir: string;
}

function resolveSafePath(rootDir: string, relativePath: string): string | null {
  if (relativePath.includes('\0')) {
    return null;
  }
  const normalized = path.posix.normalize(relativePath).replace(/^\/+/, '');
  const segments = normalized.split('/').filter(Boolean);
  if (segments.some((seg) => seg === '..' || seg.startsWith('.'))) {
    return null;
  }
  const resolvedRoot = path.resolve(rootDir);
  const target = path.resolve(resolvedRoot, ...segments);
  if (target !== resolvedRoot && !target.startsWith(`${resolvedRoot}${path.sep}`)) {
    return null;
  }
  return target;
}

/** Serves static public assets and vendored Leaflet files with traversal protection. */
export async function tryServeStaticFile(
  pathname: string,
  method: string,
  roots: StaticRoots,
  res: ServerResponse
): Promise<boolean> {
  let rootDir = roots.publicDir;
  let rel = pathname === '/' ? 'index.html' : pathname;

  if (pathname.startsWith('/vendor/leaflet/')) {
    rootDir = roots.leafletDir;
    rel = pathname.slice('/vendor/leaflet/'.length);
  }

  const filePath = resolveSafePath(rootDir, rel);
  if (!filePath) {
    return false;
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      return false;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
    res.statusCode = 200;
    res.setHeader('Content-Type', mime);
    res.setHeader(
      'Cache-Control',
      pathname.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache'
    );
    if (method === 'HEAD') {
      res.end();
      return true;
    }
    const content = await readFile(filePath);
    res.end(content);
    return true;
  } catch {
    return false;
  }
}
