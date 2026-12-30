import crypto from 'node:crypto';
import { Router } from 'express';
import { collections } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  parseLimit,
  searchRegex,
  serializeWithProfiles,
  validateRequestInput,
} from '../services/posts.js';
import { removeFile } from '../storage.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { ownerDetail, requestOut } from '../utils/serialize.js';

const router = Router();

function buildFilter(query) {
  const filter = {};
  if (query.status) filter.status = String(query.status);
  if (query.university) filter.university = String(query.university);
  if (query.user_id) filter.user_id = String(query.user_id);
  if (query.category) filter.category = String(query.category);
  if (query.request_kind) filter.request_kind = String(query.request_kind);

  const regex = searchRegex(query.search ?? query.q);
  if (regex) {
    filter.$or = [{ title: regex }, { subjects_taught: regex }, { description: regex }];
  }
  return filter;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { requests } = collections();
    const filter = buildFilter(req.query || {});
    const limit = parseLimit(req.query?.limit, 60, 100);
    const offset = Math.max(0, Number.parseInt(req.query?.offset, 10) || 0);

    const [docs, total] = await Promise.all([
      requests.find(filter).sort({ created_at: -1 }).skip(offset).limit(limit).toArray(),
      requests.countDocuments(filter),
    ]);
    // Request cards show the owner's WhatsApp contact once the viewer is verified.
    const data = await serializeWithProfiles(docs, 'user_id', requestOut, { includeWhatsapp: true });
    res.json({ data, total });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { requests, profiles } = collections();
    const doc = await requests.findOne({ _id: String(req.params.id || '') });
    if (!doc) throw new ApiError(404, 'This request is no longer available.');
    const owner = await profiles.findOne({ _id: doc.user_id });
    res.json(requestOut(doc, owner ? ownerDetail(owner) : null));
  }),
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.profile.onboarding_completed) {
      throw new ApiError(403, 'Complete your profile setup before posting.');
    }
    const fields = validateRequestInput(req.body, req.userId);
    const now = new Date();
    const doc = {
      _id: crypto.randomUUID(),
      user_id: req.userId,
      ...fields,
      status: 'open',
      created_at: now,
      updated_at: now,
    };
    const { requests } = collections();
    await requests.insertOne(doc);
    res.status(201).json(requestOut(doc, ownerDetail(req.profile)));
  }),
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { requests } = collections();
    const doc = await requests.findOne({ _id: String(req.params.id || '') });
    if (!doc) throw new ApiError(404, 'Request not found.');
    if (doc.user_id !== req.userId && !req.profile.is_admin) {
      throw new ApiError(403, 'You can only edit your own requests.');
    }

    const status = req.body?.status;
    if (status !== 'open' && status !== 'fulfilled') {
      throw new ApiError(400, 'Status must be either open or fulfilled.');
    }

    const updated = await requests.findOneAndUpdate(
      { _id: doc._id },
      { $set: { status, updated_at: new Date() } },
      { returnDocument: 'after', includeResultMetadata: false },
    );
    res.json(requestOut(updated));
  }),
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { requests } = collections();
    const doc = await requests.findOne({ _id: String(req.params.id || '') });
    if (!doc) throw new ApiError(404, 'Request not found.');
    if (doc.user_id !== req.userId && !req.profile.is_admin) {
      throw new ApiError(403, 'You can only delete your own requests.');
    }

    await requests.deleteOne({ _id: doc._id });
    if (doc.image_path) await removeFile(doc.image_path);
    res.json({ ok: true, id: String(doc._id) });
  }),
);

export default router;
