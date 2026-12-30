import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');

function parseList(value, fallback = []) {
  const raw = String(value || '').trim();
  if (!raw) return fallback;
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const port = Number(process.env.PORT || 5000);

export const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port,
  serverRoot,
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbDb: process.env.MONGODB_DB || 'campusbazaar',
  jwtSecret:
    process.env.JWT_SECRET ||
    (nodeEnv === 'test' ? 'campusbazaar-test-secret' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: parseList(process.env.CLIENT_ORIGINS || process.env.CLIENT_URL, [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://campusbazaar01.vercel.app',
  ]),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(
    /\/$/,
    '',
  ),
  appUrl: (
    process.env.APP_URL ||
    parseList(process.env.CLIENT_ORIGINS || process.env.CLIENT_URL, ['http://localhost:5173'])[0] ||
    'http://localhost:5173'
  ).replace(/\/$/, ''),
  uploadDir: process.env.UPLOAD_DIR || path.join(serverRoot, '.uploads'),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'campusbazaar',
  },
  resend: {
    apiKey: process.env.RESEND_API_KEY || '',
    from: process.env.EMAIL_FROM || 'CampusBazaar <onboarding@resend.dev>',
  },
  exposeResetLink:
    nodeEnv !== 'production' || String(process.env.EXPOSE_RESET_LINK).toLowerCase() === 'true',
};
