import crypto from 'node:crypto';
import { Router } from 'express';
import { collections } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { parseLimit, serializeWithProfiles } from '../services/posts.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { ownerSummary, reviewOut } from '../utils/serialize.js';
import { cleanText } from '../utils/validate.js';

const router = Router();

async function recomputeRating(revieweeId, now = new Date()) {
  const { reviews, profiles } = collections();
  const [stats] = await reviews
    .aggregate([
      { $match: { reviewee_id: revieweeId } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    .toArray();

  const rating_average = stats ? Math.round(Number(stats.avg) * 100) / 100 : 0;
  const rating_count = stats ? Number(stats.count) : 0;
  await profiles.updateOne(
    { _id: revieweeId },
    { $set: { rating_average, rating_count, updated_at: now } },
  );
  return { rating_average, rating_count };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const revieweeId = cleanText(req.query?.reviewee_id);
    if (!revieweeId) throw new ApiError(400, 'reviewee_id is required.');

    const { reviews } = collections();
    const limit = parseLimit(req.query?.limit, 50, 100);
    const docs = await reviews
      .find({ reviewee_id: revieweeId })
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray();
    const data = await serializeWithProfiles(docs, 'reviewer_id', reviewOut);
    res.json({ data, total: data.length });
  }),
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const revieweeId = cleanText(body.reviewee_id);
    if (!revieweeId) throw new ApiError(400, 'Choose the student you are reviewing.');
    if (revieweeId === req.userId) throw new ApiError(400, 'You cannot review yourself.');

    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new ApiError(400, 'Choose a star rating from 1 to 5.');
    }
    const comment = cleanText(body.comment);
    if (comment.length < 3) {
      throw new ApiError(400, 'Write a short review (at least 3 characters).');
    }
    if (comment.length > 600) {
      throw new ApiError(400, 'Keep your review under 600 characters.');
    }

    const { reviews, profiles } = collections();
    const reviewee = await profiles.findOne({ _id: revieweeId });
    if (!reviewee) throw new ApiError(404, 'Student profile not found.');

    const now = new Date();
    const existing = await reviews.findOne({ reviewer_id: req.userId, reviewee_id: revieweeId });
    let saved;

    if (existing) {
      saved = await reviews.findOneAndUpdate(
        { _id: existing._id },
        { $set: { rating, comment, updated_at: now } },
        { returnDocument: 'after', includeResultMetadata: false },
      );
    } else {
      const doc = {
        _id: crypto.randomUUID(),
        reviewer_id: req.userId,
        reviewee_id: revieweeId,
        rating,
        comment,
        created_at: now,
        updated_at: now,
      };
      try {
        await reviews.insertOne(doc);
        saved = doc;
      } catch (error) {
        if (error?.code !== 11000) throw error;
        // Concurrent first review for the same pair: fall back to an update.
        saved = await reviews.findOneAndUpdate(
          { reviewer_id: req.userId, reviewee_id: revieweeId },
          { $set: { rating, comment, updated_at: now } },
          { returnDocument: 'after', includeResultMetadata: false },
        );
      }
    }

    const stats = await recomputeRating(revieweeId, now);
    res.status(201).json({
      ...reviewOut(saved, ownerSummary(req.profile)),
      reviewee_stats: stats,
    });
  }),
);

export default router;
