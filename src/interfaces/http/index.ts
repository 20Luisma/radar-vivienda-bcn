import { RadiografiaService } from '../../application/radiografiaService.js';
import { DiskCacheStore } from '../../infrastructure/cache.js';
import { loadConfig } from '../../infrastructure/config.js';
import { ErrorLogger } from '../../infrastructure/logger.js';
import { FixtureDataProvider } from '../../infrastructure/sources/fixtureProvider.js';
import { LiveDataProvider } from '../../infrastructure/sources/liveProvider.js';
import { createHttpServer } from './server.js';

const config = loadConfig();
const logger = new ErrorLogger(config.logDir, config.sentryDsn);
const cache = new DiskCacheStore(config.cacheDir);
const provider = config.offlineFixtures
  ? new FixtureDataProvider()
  : new LiveDataProvider(config, cache, logger);
const service = new RadiografiaService(provider, logger);
const server = createHttpServer({ service, config, logger });

process.on('uncaughtException', (err) => {
  logger.error('uncaught_exception', err);
});

process.on('unhandledRejection', (reason) => {
  logger.error('unhandled_rejection', reason);
});

function shutdown(signal: string): void {
  logger.info('server_shutdown', { signal });
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

server.listen(config.port, config.host, () => {
  const url = `http://${config.host}:${config.port}`;
  logger.info('server_started', { url, mode: config.offlineFixtures ? 'fixtures' : 'live' });
  console.log(`Radar Vivienda BCN listening on ${url}`);
});
