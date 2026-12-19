import { createServer, type Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createApp } from './app.ts';
import { env } from './config/env.ts';
import { disconnectPrisma } from './config/prisma.ts';
import { initStore } from './db/store.ts';
import { initSocketServer } from './realtime/socket.ts';
import { logger } from './utils/logger.ts';

export async function startServer(): Promise<Server> {
  initStore();
  const app = await createApp();
  const server = createServer(app);
  const io = initSocketServer(server);

  server.listen(env.port, '0.0.0.0', () => {
    logger.info(`Sha G server listening on http://0.0.0.0:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, closing server gracefully...`);
    io.close();
    server.close(async () => {
      await disconnectPrisma();
      logger.info('Server closed.');
      process.exit(0);
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

const isDirectEntry =
  Boolean(process.argv[1]) &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectEntry) {
  startServer().catch((err) => {
    logger.error('Failed to start Sha G server', err);
    process.exit(1);
  });
}
