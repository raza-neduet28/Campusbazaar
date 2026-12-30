import path from 'node:path';
import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { isCloudinaryEnabled, storageMode } from './storage.js';
import { ApiError } from './utils/http.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import listingRoutes from './routes/listings.js';
import profileRoutes from './routes/profiles.js';
import requestRoutes from './routes/requests.js';
import resourceRoutes from './routes/resources.js';
import reviewRoutes from './routes/reviews.js';
import uploadRoutes from './routes/uploads.js';

const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.clientOrigins.includes('*') || config.clientOrigins.includes(origin)) {
          return callback(null, true);
        }
        if (!config.isProduction && LOCALHOST_ORIGIN.test(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  // Public uploads in local-disk mode. Private id-cards are never served from
  // here — they are only reachable through the signed /api/uploads/private route.
  const staticOptions = { fallthrough: true, index: false, redirect: false };
  app.use(
    '/uploads/listing-images',
    express.static(path.join(config.uploadDir, 'listing-images'), { ...staticOptions, maxAge: '30d' }),
  );
  app.use(
    '/uploads/study-resources',
    express.static(path.join(config.uploadDir, 'study-resources'), {
      ...staticOptions,
      maxAge: '1h',
      setHeaders(res) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  app.get('/', (_req, res) => {
    res.json({ name: 'CampusBazaar API', ok: true });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'campusbazaar-api',
      storage: storageMode(),
      cloudinary: isCloudinaryEnabled,
      time: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/profiles', profileRoutes);
  app.use('/api/listings', listingRoutes);
  app.use('/api/requests', requestRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof ApiError) {
      res.status(err.status).json({ error: err.message, ...(err.extra || {}) });
      return;
    }
    if (err instanceof multer.MulterError) {
      res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
        error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large.' : 'Upload failed.',
      });
      return;
    }
    if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
      res.status(400).json({ error: 'Invalid JSON body.' });
      return;
    }
    if (err?.code === 11000) {
      res.status(409).json({ error: 'That record already exists.' });
      return;
    }

    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
  });

  return app;
}
