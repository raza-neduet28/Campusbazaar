import { Router } from 'express';
import multer from 'multer';
import { collections } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { BUCKETS, removeFile, uploadFile } from '../storage.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { publicProfile, selfProfile } from '../utils/serialize.js';
import {
  SEMESTERS,
  UNIVERSITIES,
  WHATSAPP_PATTERN,
  cleanText,
} from '../utils/validate.js';

const router = Router();

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const idCardUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    if (!BUCKETS['id-cards'].types.includes(file.mimetype)) {
      cb(new ApiError(400, 'Use a JPG, PNG or WebP photo of your Student ID.'));
      return;
    }
    cb(null, true);
  },
}).single('file');

const PROTECTED_FIELDS = [
  'email',
  'password',
  'password_hash',
  'is_admin',
  'is_verified',
  'verification_status',
  'verification_method',
  'id_card_path',
  'verification_rejection_reason',
  'verified_at',
  'rating_average',
  'rating_count',
  'contributor_points',
];

router.get('/me', requireAuth, (req, res) => {
  res.json(selfProfile(req.profile));
});

router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const touchedProtected = PROTECTED_FIELDS.filter((field) => field in body);
    if (touchedProtected.length > 0) {
      throw new ApiError(400, 'Those profile fields cannot be changed.');
    }

    const updates = {};

    if ('full_name' in body) {
      const value = cleanText(body.full_name);
      if (value.length < 2 || value.length > 100) {
        throw new ApiError(400, 'Enter your full name (2–100 characters).');
      }
      updates.full_name = value;
    }
    if ('university' in body) {
      if (!UNIVERSITIES.includes(body.university)) {
        throw new ApiError(400, 'Choose a valid university.');
      }
      updates.university = body.university;
    }
    if ('department' in body) {
      const value = cleanText(body.department);
      if (value.length < 2 || value.length > 80) {
        throw new ApiError(400, 'Enter your department or faculty (2–80 characters).');
      }
      updates.department = value;
    }
    if ('semester' in body) {
      if (!SEMESTERS.includes(body.semester)) {
        throw new ApiError(400, 'Choose a valid semester.');
      }
      updates.semester = body.semester;
    }
    if ('whatsapp' in body) {
      const value = cleanText(body.whatsapp);
      if (!WHATSAPP_PATTERN.test(value)) {
        throw new ApiError(400, 'Enter a valid Pakistani mobile number, e.g. 300 1234567.');
      }
      updates.whatsapp = value;
    }
    if ('onboarding_completed' in body) {
      if (typeof body.onboarding_completed !== 'boolean') {
        throw new ApiError(400, 'onboarding_completed must be true or false.');
      }
      updates.onboarding_completed = body.onboarding_completed;
    }

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, 'No profile changes were provided.');
    }
    updates.updated_at = new Date();

    const { profiles } = collections();
    const updated = await profiles.findOneAndUpdate(
      { _id: req.profile._id },
      { $set: updates },
      { returnDocument: 'after', includeResultMetadata: false },
    );
    if (!updated) throw new ApiError(404, 'Student profile not found.');

    res.json(selfProfile(updated));
  }),
);

router.post(
  '/me/student-id',
  requireAuth,
  idCardUpload,
  asyncHandler(async (req, res) => {
    const profile = req.profile;

    if (profile.is_verified || profile.verification_status === 'approved') {
      throw new ApiError(400, 'Your profile is already verified.');
    }
    if (profile.verification_method === 'edu_email') {
      throw new ApiError(400, 'University email accounts are verified automatically.');
    }
    if (!req.file) {
      throw new ApiError(400, 'Choose a photo of your Student ID first.');
    }

    const uploaded = await uploadFile({ bucket: 'id-cards', userId: req.userId, file: req.file });
    const previousPath =
      profile.id_card_path && profile.id_card_path !== uploaded.path ? profile.id_card_path : null;

    const { profiles } = collections();
    const now = new Date();
    let updated;
    try {
      updated = await profiles.findOneAndUpdate(
        {
          _id: profile._id,
          is_verified: { $ne: true },
          verification_status: { $ne: 'approved' },
          verification_method: { $ne: 'edu_email' },
        },
        {
          $set: {
            id_card_path: uploaded.path,
            verification_status: 'pending',
            verification_method: 'student_id',
            is_verified: false,
            verification_rejection_reason: null,
            verified_at: null,
            updated_at: now,
          },
        },
        { returnDocument: 'after', includeResultMetadata: false },
      );
    } catch (error) {
      await removeFile(uploaded.path);
      throw error;
    }

    if (!updated) {
      await removeFile(uploaded.path);
      throw new ApiError(400, 'Your profile is already verified.');
    }

    if (previousPath) await removeFile(previousPath);
    res.json(selfProfile(updated));
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { profiles } = collections();
    const profile = await profiles.findOne({ _id: String(req.params.id || '') });
    if (!profile) throw new ApiError(404, 'Student profile not found.');
    res.json(publicProfile(profile));
  }),
);

export default router;
