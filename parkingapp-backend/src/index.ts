import { getConfig } from './config';
import { createApp } from './app';
import { logger } from './middleware/logger';
import { closePool } from './db/pool';

// Fails fast on missing required env vars
const config = getConfig();

const app = createApp();

const server = app.listen(config.PORT, () => {
  logger.info({ port: config.PORT, env: config.NODE_ENV }, 'Server started');
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutdown signal received');
  server.close(async () => {
    await closePool();
    logger.info('Server closed');
    process.exit(0);
  });
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
