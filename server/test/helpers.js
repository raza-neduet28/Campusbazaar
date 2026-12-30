import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Must run before `../src/config.js` is evaluated (it reads env at import time).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'campusbazaar-test-secret-1234567890';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'campusbazaar-test-uploads-'));
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';
process.env.RESEND_API_KEY = '';

export const uploadDir = process.env.UPLOAD_DIR;

export async function startTestServer({ seed = true } = {}) {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const mongod = await MongoMemoryServer.create();
  const db = await import('../src/db.js');
  const { createApp } = await import('../src/app.js');

  await db.connectDb(mongod.getUri(), 'campusbazaar_test');
  const app = createApp();

  if (seed) {
    const { seedDatabase } = await import('../src/scripts/seed.js');
    await seedDatabase({ log: () => {} });
  }

  return {
    app,
    mongod,
    collections: db.collections,
    async cleanup() {
      await db.closeDb();
      await mongod.stop();
    },
  };
}
