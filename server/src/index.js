import { config } from './config.js';
import { closeDb, connectDb } from './db.js';
import { createApp } from './app.js';
import { storageMode } from './storage.js';

async function main() {
  if (!config.jwtSecret || (config.isProduction && config.jwtSecret.length < 32)) {
    throw new Error(
      'JWT_SECRET is missing or too short. Set a long random string (32+ characters) in server/.env.',
    );
  }
  if (!config.mongodbUri) {
    throw new Error(
      'MONGODB_URI is not set. Copy server/.env.example to server/.env and paste your MongoDB Atlas connection string.',
    );
  }

  await connectDb(config.mongodbUri, config.mongodbDb);
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`CampusBazaar API listening on port ${config.port} (storage: ${storageMode()})`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received — shutting down.`);
    server.close(async () => {
      await closeDb().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('Failed to start the CampusBazaar API:', error?.message || error);
  process.exit(1);
});
