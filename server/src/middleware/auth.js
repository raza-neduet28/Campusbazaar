import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { collections } from '../db.js';
import { ApiError } from '../utils/http.js';

export function signToken(userId, sessionVersion = 0) {
  return jwt.sign(
    { sub: String(userId), sv: Number(sessionVersion) || 0 },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );
}

function tokenVersion(payload) {
  return Number(payload?.sv) || 0;
}

function profileVersion(profile) {
  return Number(profile?.session_version) || 0;
}

function readBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Require a valid JWT. Attaches `req.userId` and loads the fresh profile from
 * MongoDB into `req.profile` so verification/admin changes apply immediately
 * (a stale token can never keep elevated access).
 */
export async function requireAuth(req, _res, next) {
  try {
    const token = readBearerToken(req);
    if (!token) {
      throw new ApiError(401, 'You must be signed in to do that.');
    }
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new ApiError(401, 'Your session has expired. Please sign in again.');
    }
    const userId = payload?.sub;
    if (!userId) throw new ApiError(401, 'Your session is invalid. Please sign in again.');

    const { profiles } = collections();
    const profile = await profiles.findOne({ _id: String(userId) });
    if (!profile) {
      throw new ApiError(401, 'Your account could not be found. Please sign in again.');
    }
    // Password resets bump session_version so older tokens stop working.
    if (tokenVersion(payload) !== profileVersion(profile)) {
      throw new ApiError(401, 'Your session has expired. Please sign in again.');
    }
    req.userId = String(userId);
    req.profile = profile;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, _res, next) {
  if (!req.profile?.is_admin) {
    return next(new ApiError(403, 'Admin access is required for this action.'));
  }
  return next();
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = readBearerToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, config.jwtSecret);
    if (!payload?.sub) return next();
    const { profiles } = collections();
    const profile = await profiles.findOne({ _id: String(payload.sub) });
    if (profile && tokenVersion(payload) === profileVersion(profile)) {
      req.profile = profile;
      req.userId = String(payload.sub);
    }
    return next();
  } catch {
    // A bad/expired token on a public endpoint is treated as signed out.
    return next();
  }
}
