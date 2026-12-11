import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`[server] Listening on port ${env.port}`);
  console.log(`[server] API prefix: ${env.apiPrefix}`);
});

let isShuttingDown = false;

const shutdown = (signal: string): void => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[server] Received ${signal}. Shutting down gracefully...`);

  server.close((error) => {
    if (error) {
      console.error('[server] Error during shutdown:', error);
      process.exit(1);
    }
    console.log('[server] Shutdown complete.');
    process.exit(0);
  });

  // Force exit if graceful shutdown hangs.
  setTimeout(() => {
    console.error('[server] Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

