import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';
import { collections } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { sendPasswordResetEmail } from '../services/email.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { authUser, selfProfile } from '../utils/serialize.js';
import { cleanText, isEduEmail, isValidEmail, normalizeEmail } from '../utils/validate.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.isTest,
  message: { error: 'Too many attempts. Please wait a moment and try again.' },
});

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const BCRYPT_ROUNDS = 10;

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function sessionPayload(profileDoc) {
  return {
    token: signToken(profileDoc._id, profileDoc.session_version || 0),
    user: authUser(profileDoc),
    profile: selfProfile(profileDoc),
  };
}

function readPassword(body) {
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!password) throw new ApiError(400, 'Enter your password.');
  if (password.length < 8) {
    throw new ApiError(400, 'Password is too short. Use at least 8 characters.');
  }
  if (password.length > 200) {
    throw new ApiError(400, 'Password is too long.');
  }
  return password;
}

router.post(
  '/signup',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) throw new ApiError(400, 'Enter a valid email address.');
    const password = readPassword(req.body);

    const rawName = cleanText(req.body?.full_name);
    if (rawName.length > 0 && rawName.length < 2) {
      throw new ApiError(400, 'Enter your full name.');
    }
    if (rawName.length > 100) {
      throw new ApiError(400, 'Keep your name under 100 characters.');
    }
    const fullName = (rawName || email.split('@')[0] || 'Student').slice(0, 100);

    const { profiles } = collections();
    const existing = await profiles.findOne({ email });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists. Try signing in instead.');
    }

    const now = new Date();
    const edu = isEduEmail(email);
    const doc = {
      _id: crypto.randomUUID(),
      email,
      password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      full_name: fullName,
      university: null,
      department: null,
      semester: null,
      whatsapp: null,
      onboarding_completed: false,
      is_verified: edu,
      verification_status: edu ? 'approved' : 'none',
      verification_method: edu ? 'edu_email' : 'none',
      id_card_path: null,
      verification_rejection_reason: null,
      verified_at: edu ? now : null,
      is_admin: false,
      rating_average: 0,
      rating_count: 0,
      contributor_points: 0,
      session_version: 0,
      created_at: now,
      updated_at: now,
    };

    try {
      await profiles.insertOne(doc);
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(409, 'An account with this email already exists. Try signing in instead.');
      }
      throw error;
    }

    res.status(201).json(sessionPayload(doc));
  }),
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      throw new ApiError(400, 'Enter your email and password.');
    }

    const { profiles } = collections();
    const profile = await profiles.findOne({ email });
    const invalid = new ApiError(401, 'Invalid login credentials. Please try again.');
    if (!profile?.password_hash) throw invalid;

    const matches = await bcrypt.compare(password, profile.password_hash);
    if (!matches) throw invalid;

    res.json(sessionPayload(profile));
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: authUser(req.profile), profile: selfProfile(req.profile) });
  }),
);

router.post('/signout', (_req, res) => {
  // JWTs are stateless; the client discards its token. Kept for API parity.
  res.json({ ok: true });
});

router.post(
  '/forgot-password',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) throw new ApiError(400, 'Enter a valid email address.');

    const { profiles } = collections();
    const profile = await profiles.findOne({ email });
    let resetUrl = null;

    if (profile) {
      const token = crypto.randomBytes(32).toString('hex');
      const now = new Date();
      await profiles.updateOne(
        { _id: profile._id },
        {
          $set: {
            reset_token_hash: sha256(token),
            reset_token_expires: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
            updated_at: now,
          },
        },
      );
      resetUrl = `${config.appUrl}/auth?reset_token=${encodeURIComponent(token)}`;
      await sendPasswordResetEmail({ to: email, name: profile.full_name, resetUrl });
    }

    // Always answer the same way so the endpoint cannot be used to discover
    // which emails have accounts. In development the link is also returned so
    // the flow works without an email provider.
    const payload = { ok: true };
    if (resetUrl && config.exposeResetLink) payload.reset_url = resetUrl;
    res.json(payload);
  }),
);

router.post(
  '/reset-password',
  authLimiter,
  asyncHandler(async (req, res) => {
    const token = cleanText(req.body?.token);
    if (!token) {
      throw new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');
    }
    const password = readPassword(req.body);

    const { profiles } = collections();
    const profile = await profiles.findOne({
      reset_token_hash: sha256(token),
      reset_token_expires: { $gt: new Date() },
    });
    if (!profile) {
      throw new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');
    }

    if (profile.password_hash && (await bcrypt.compare(password, profile.password_hash))) {
      throw new ApiError(400, 'Choose a password that is different from your current one.');
    }

    const now = new Date();
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const updated = await profiles.findOneAndUpdate(
      { _id: profile._id },
      {
        $set: { password_hash: passwordHash, updated_at: now },
        $unset: { reset_token_hash: '', reset_token_expires: '' },
        // Invalidate every JWT issued before this password change.
        $inc: { session_version: 1 },
      },
      { returnDocument: 'after', includeResultMetadata: false },
    );
    if (!updated) throw new ApiError(400, 'This reset link is invalid or has expired.');

    res.json(sessionPayload(updated));
  }),
);

export default router;
