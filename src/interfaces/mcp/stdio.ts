#!/usr/bin/env node
import readline from 'node:readline';
import { RadiografiaService } from '../../application/radiografiaService.js';
import { DiskCacheStore } from '../../infrastructure/cache.js';
import { loadConfig } from '../../infrastructure/config.js';
import { ErrorLogger } from '../../infrastructure/logger.js';
import { FixtureDataProvider } from '../../infrastructure/sources/fixtureProvider.js';
import { LiveDataProvider } from '../../infrastructure/sources/liveProvider.js';
import { handleMcpJsonRpc } from './handler.js';

const config = loadConfig();
const logger = new ErrorLogger(config.logDir, config.sentryDsn);
const cache = new DiskCacheStore(config.cacheDir);
const provider = config.offlineFixtures
  ? new FixtureDataProvider()
  : new LiveDataProvider(config, cache, logger);
const service = new RadiografiaService(provider, logger);

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) {
    return;
  }
  void (async () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`);
      return;
    }
    try {
      const outcome = await handleMcpJsonRpc(parsed, service);
      if (outcome.kind === 'response') {
        process.stdout.write(`${JSON.stringify(outcome.body)}\n`);
      }
    } catch (err) {
      logger.error('mcp_stdio_error', err);
      const id = parsed && typeof parsed === 'object' && 'id' in parsed ? (parsed as { id: unknown }).id : null;
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: id ?? null, error: { code: -32603, message: 'Internal error' } })}\n`
      );
    }
  })();
});
