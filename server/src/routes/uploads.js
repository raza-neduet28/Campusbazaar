import fs from 'node:fs';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import {
  BUCKETS,
  isCloudinaryEnabled,
  isOwnedPath,
  readLocalPrivateFile,
  removeFile,
  uploadFile,
  verifyLocalPrivateRequest,
  storageMode,
} from '../storage.js';
import { ApiError, asyncHandler } from '../utils/http.js';

const router = Router();

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

function singleUpload(bucket, maxBytes) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
    fileFilter(_req, file, cb) {
      if (!BUCKETS[bucket].types.includes(file.mimetype)) {
        cb(
          new ApiError(
            400,
            bucket === 'study-resources'
              ? 'Upload your notes as a PDF file.'
              : 'Use a JPG, PNG or WebP image.',
          ),
        );
        return;
      }
      cb(null, true);
    },
  }).single('file');

  return (req, res, next) => {
    upload(req, res, (error) => {
      if (!error) return next();
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return next(
            new ApiError(
              413,
              bucket === 'study-resources'
                ? 'PDF must be 10 MB or smaller.'
                : 'Image must be 5 MB or smaller.',
            ),
          );
        }
        return next(new ApiError(400, 'Upload failed. Please choose a single file and try again.'));
      }
      return next(error);
    });
  };
}

function handleUpload(bucket) {
  return asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, 'No file was uploaded.');
    const result = await uploadFile({ bucket, userId: req.userId, file: req.file });
    res.status(201).json({ url: result.url, path: result.path });
  });
}

router.post(
  '/listing-image',
  requireAuth,
  singleUpload('listing-images', MAX_IMAGE_BYTES),
  handleUpload('listing-images'),
);

router.post(
  '/resource',
  requireAuth,
  singleUpload('study-resources', MAX_PDF_BYTES),
  handleUpload('study-resources'),
);

router.delete(
  '/:bucket',
  requireAuth,
  asyncHandler(async (req, res) => {
    const bucket = String(req.params.bucket || '');
    if (bucket !== 'listing-images' && bucket !== 'study-resources') {
      throw new ApiError(400, 'Unknown storage bucket.');
    }
    const storagePath = String(req.query?.path || req.body?.path || '');
    if (!isOwnedPath(bucket, req.userId, storagePath)) {
      throw new ApiError(403, 'You can only remove files that you uploaded.');
    }
    await removeFile(storagePath);
    res.json({ ok: true });
  }),
);

/**
 * Serves private Student ID files in local-disk mode through a time-limited
 * HMAC-signed URL (Cloudinary mode uses signed Cloudinary URLs directly).
 */
router.get('/private', async (req, res) => {
  if (isCloudinaryEnabled) {
    res.status(404).json({ error: 'Not found.' });
    return;
  }
  const storagePath = String(req.query?.path || '');
  const expires = String(req.query?.expires || '');
  const sig = String(req.query?.sig || '');
  if (!verifyLocalPrivateRequest({ path: storagePath, expires, sig })) {
    res.status(403).json({ error: 'This preview link is invalid or has expired.' });
    return;
  }
  try {
    const { absolute, contentType } = readLocalPrivateFile(storagePath);
    await fs.promises.access(absolute, fs.constants.R_OK);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(absolute);
  } catch {
    res.status(404).json({ error: 'File not found.' });
  }
});

router.get('/status', (_req, res) => {
  res.json({ storage: storageMode() });
});

export default router;
