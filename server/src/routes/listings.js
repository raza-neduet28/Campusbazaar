import crypto from 'node:crypto';
import { Router } from 'express';
import { collections } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  parseLimit,
  parseSort,
  searchRegex,
  serializeWithProfiles,
  validateListingInput,
} from '../services/posts.js';
import { removeFile } from '../storage.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { listingOut, ownerDetail } from '../utils/serialize.js';

const router = Router();

const SORTS = {
  newest: { created_at: -1 },
  price_asc: { price: 1, created_at: -1 },
  price_desc: { price: -1, created_at: -1 },
};

function buildFilter(query) {
  const filter = {};
  if (query.status) filter.status = String(query.status);
  if (query.university) filter.university = String(query.university);
  if (query.user_id) filter.user_id = String(query.user_id);
  if (query.rate_type) filter.rate_type = String(query.rate_type);
  if (query.offers_free_demo === 'true') filter.offers_free_demo = true;
  if (query.offers_free_demo === 'false') filter.offers_free_demo = false;

  const categories = [];
  if (query.category) categories.push(String(query.category));
  if (query.categories) {
    for (const item of String(query.categories).split(',')) {
      const value = item.trim();
      if (value) categories.push(value);
    }
  }
  if (categories.length === 1) filter.category = categories[0];
  else if (categories.length > 1) filter.category = { $in: [...new Set(categories)] };

  const regex = searchRegex(query.search ?? query.q);
  if (regex) {
    filter.$or = [{ title: regex }, { subjects_taught: regex }, { description: regex }];
  }
  return filter;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { listings } = collections();
    const filter = buildFilter(req.query || {});
    const sort = SORTS[parseSort(req.query?.sort, Object.keys(SORTS), 'newest')];
    const limit = parseLimit(req.query?.limit, 60, 100);
    const offset = Math.max(0, Number.parseInt(req.query?.offset, 10) || 0);

    const [docs, total] = await Promise.all([
      listings.find(filter).sort(sort).skip(offset).limit(limit).toArray(),
      listings.countDocuments(filter),
    ]);
    const data = await serializeWithProfiles(docs, 'user_id', listingOut);
    res.json({ data, total });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { listings, profiles } = collections();
    const doc = await listings.findOne({ _id: String(req.params.id || '') });
    if (!doc) throw new ApiError(404, 'This listing is no longer available.');
    const owner = await profiles.findOne({ _id: doc.user_id });
    res.json(listingOut(doc, owner ? ownerDetail(owner) : null));
  }),
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.profile.onboarding_completed) {
      throw new ApiError(403, 'Complete your profile setup before posting.');
    }
    const fields = validateListingInput(req.body, req.userId);
    const now = new Date();
    const doc = {
      _id: crypto.randomUUID(),
      user_id: req.userId,
      ...fields,
      status: 'active',
      created_at: now,
      updated_at: now,
    };
    const { listings } = collections();
    await listings.insertOne(doc);
    res.status(201).json(listingOut(doc, ownerDetail(req.profile)));
  }),
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { listings } = collections();
    const doc = await listings.findOne({ _id: String(req.params.id || '') });
    if (!doc) throw new ApiError(404, 'Listing not found.');
    if (doc.user_id !== req.userId && !req.profile.is_admin) {
      throw new ApiError(403, 'You can only edit your own listings.');
    }

    const status = req.body?.status;
    if (status !== 'active' && status !== 'sold') {
      throw new ApiError(400, 'Status must be either active or sold.');
    }

    const updated = await listings.findOneAndUpdate(
      { _id: doc._id },
      { $set: { status, updated_at: new Date() } },
      { returnDocument: 'after', includeResultMetadata: false },
    );
    res.json(listingOut(updated));
  }),
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { listings } = collections();
    const doc = await listings.findOne({ _id: String(req.params.id || '') });
    if (!doc) throw new ApiError(404, 'Listing not found.');
    if (doc.user_id !== req.userId && !req.profile.is_admin) {
      throw new ApiError(403, 'You can only delete your own listings.');
    }

    await listings.deleteOne({ _id: doc._id });
    if (doc.image_path) await removeFile(doc.image_path);
    res.json({ ok: true, id: String(doc._id) });
  }),
);

export default router;
