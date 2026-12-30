import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { config } from './config.js';
import { ApiError } from './utils/http.js';

export const BUCKETS = {
  'listing-images': { public: true, resourceType: 'image', types: ['image/jpeg', 'image/png', 'image/webp'] },
  'study-resources': { public: true, resourceType: 'raw', types: ['application/pdf'] },
  'id-cards': { public: false, resourceType: 'image', types: ['image/jpeg', 'image/png', 'image/webp'] },
};

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

const MIME_BY_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

export const isCloudinaryEnabled = Boolean(
  config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret,
);

if (isCloudinaryEnabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

export function storageMode() {
  return isCloudinaryEnabled ? 'cloudinary' : 'local';
}

function extensionFor(file) {
  const fromMime = EXT_BY_MIME[file.mimetype];
  if (fromMime) return fromMime;
  const fromName = path.extname(file.originalname || '').replace('.', '').toLowerCase();
  if (fromName && MIME_BY_EXT[fromName]) return fromName === 'jpeg' ? 'jpg' : fromName;
  throw new ApiError(400, 'Unsupported file type.');
}

function sanitizePathSegment(value) {
  return String(value || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

/** Prefix every storage path in a user's folder starts with (local vs Cloudinary layout). */
export function userPrefix(bucket, userId) {
  if (!BUCKETS[bucket]) throw new ApiError(400, 'Unknown storage bucket.');
  const uid = sanitizePathSegment(userId);
  if (isCloudinaryEnabled) {
    return `${config.cloudinary.folder}/${bucket}/${uid}/`;
  }
  return `${bucket}/${uid}/`;
}

export function isOwnedPath(bucket, userId, storagePath) {
  const value = String(storagePath || '');
  if (!value || value.includes('..') || value.startsWith('/')) return false;
  return value.startsWith(userPrefix(bucket, userId));
}

function localAbsolutePath(storagePath) {
  const root = path.resolve(config.uploadDir);
  const absolute = path.resolve(root, storagePath);
  if (absolute !== root && !absolute.startsWith(root + path.sep)) {
    throw new ApiError(400, 'Invalid storage path.');
  }
  return absolute;
}

function uploadToCloudinary({ bucket, userId, buffer, ext }) {
  const def = BUCKETS[bucket];
  const folder = `${config.cloudinary.folder}/${bucket}/${sanitizePathSegment(userId)}`;
  const options = {
    folder,
    resource_type: def.resourceType,
    type: def.public ? 'upload' : 'private',
    overwrite: false,
    unique_filename: false,
  };
  if (def.resourceType === 'raw') {
    options.public_id = `${crypto.randomUUID()}.${ext}`;
  } else {
    options.public_id = crypto.randomUUID();
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) {
        console.error('Cloudinary upload failed:', error?.message || error);
        reject(new ApiError(502, 'File storage is temporarily unavailable. Please try again.'));
        return;
      }
      resolve(result);
    });
    stream.end(buffer);
  });
}

/**
 * Upload a validated file buffer. Public buckets return `{ path, url }`;
 * the private id-cards bucket returns only `{ path }` (served via signed URLs).
 */
export async function uploadFile({ bucket, userId, file }) {
  const def = BUCKETS[bucket];
  if (!def) throw new ApiError(400, 'Unknown storage bucket.');
  if (!file?.buffer?.length) throw new ApiError(400, 'No file was uploaded.');
  if (!def.types.includes(file.mimetype)) {
    throw new ApiError(400, 'Unsupported file type.');
  }
  const ext = extensionFor(file);

  if (isCloudinaryEnabled) {
    const result = await uploadToCloudinary({ bucket, userId, buffer: file.buffer, ext });
    const storagePath = result.public_id;
    return {
      path: storagePath,
      url: def.public ? result.secure_url : null,
    };
  }

  const uid = sanitizePathSegment(userId);
  const filename = `${crypto.randomUUID()}.${ext}`;
  const storagePath = `${bucket}/${uid}/${filename}`;
  const absolute = localAbsolutePath(storagePath);
  await fs.promises.mkdir(path.dirname(absolute), { recursive: true });
  await fs.promises.writeFile(absolute, file.buffer);
  return {
    path: storagePath,
    url: def.public ? `${config.publicBaseUrl}/uploads/${storagePath}` : null,
  };
}

/** Best-effort delete. Never throws — callers treat cleanup as non-critical. */
export async function removeFile(storagePath) {
  const value = String(storagePath || '');
  if (!value || value.includes('..')) return false;

  if (isCloudinaryEnabled) {
    if (!value.startsWith(`${config.cloudinary.folder}/`)) return false;
    const bucket = Object.keys(BUCKETS).find((name) => value.startsWith(`${config.cloudinary.folder}/${name}/`));
    if (!bucket) return false;
    const def = BUCKETS[bucket];
    try {
      await cloudinary.uploader.destroy(value, {
        resource_type: def.resourceType,
        type: def.public ? 'upload' : 'private',
        invalidate: true,
      });
      return true;
    } catch (error) {
      console.warn('Cloudinary delete failed:', error?.message || error);
      return false;
    }
  }

  const bucket = value.split('/')[0];
  if (!BUCKETS[bucket]) return false;
  try {
    const absolute = localAbsolutePath(value);
    await fs.promises.unlink(absolute);
    return true;
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn('Local file delete failed:', error?.message || error);
    }
    return false;
  }
}

function signLocalPrivate(storagePath, expiresAt) {
  return crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`${storagePath}:${expiresAt}`)
    .digest('hex');
}

/**
 * Time-limited URL for a private file (used by the admin verification queue).
 * Cloudinary returns a signed URL; the local driver returns an HMAC-signed API
 * route that the private-file handler verifies.
 */
export function getSignedUrl(storagePath, expiresInSeconds = 60 * 60 * 2) {
  const value = String(storagePath || '');
  if (!value) return null;
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  if (isCloudinaryEnabled) {
    if (!value.startsWith(`${config.cloudinary.folder}/`)) return null;
    return cloudinary.url(value, {
      type: 'private',
      resource_type: 'image',
      sign_url: true,
      secure: true,
      expires_at: expiresAt,
    });
  }

  const signature = signLocalPrivate(value, expiresAt);
  return `${config.publicBaseUrl}/api/uploads/private?path=${encodeURIComponent(value)}&expires=${expiresAt}&sig=${signature}`;
}

export function verifyLocalPrivateRequest({ path: storagePath, expires, sig }) {
  const value = String(storagePath || '');
  const expiresAt = Number(expires);
  if (!value.startsWith('id-cards/') || value.includes('..')) return false;
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false;
  const expected = signLocalPrivate(value, expiresAt);
  const provided = String(sig || '');
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
}

export function readLocalPrivateFile(storagePath) {
  const absolute = localAbsolutePath(storagePath);
  const ext = path.extname(absolute).replace('.', '').toLowerCase();
  return { absolute, contentType: MIME_BY_EXT[ext] || 'application/octet-stream' };
}
