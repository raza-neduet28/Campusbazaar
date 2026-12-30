import { Router } from 'express';
import { collections } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { getSignedUrl } from '../storage.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { adminProfile } from '../utils/serialize.js';
import { cleanText } from '../utils/validate.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get(
  '/profiles',
  asyncHandler(async (_req, res) => {
    const { profiles } = collections();
    const rows = await profiles.find({}).sort({ created_at: -1 }).limit(500).toArray();
    const signedUrls = {};
    for (const row of rows) {
      if (row.id_card_path && !(row.id_card_path in signedUrls)) {
        signedUrls[row.id_card_path] = getSignedUrl(row.id_card_path, 60 * 60 * 2);
      }
    }
    res.json({ profiles: rows.map(adminProfile), signedUrls });
  }),
);

router.post(
  '/profiles/:id/verification',
  asyncHandler(async (req, res) => {
    const { profiles } = collections();
    const targetId = String(req.params.id || '');
    const approve = req.body?.approve;
    if (typeof approve !== 'boolean') {
      throw new ApiError(400, 'approve must be true or false.');
    }

    const target = await profiles.findOne({ _id: targetId });
    if (!target) throw new ApiError(404, 'Student profile not found.');

    const now = new Date();
    let updates;

    if (approve) {
      if (target.verification_status !== 'approved' && !target.id_card_path) {
        throw new ApiError(400, 'There is no Student ID on file to approve.');
      }
      updates = {
        is_verified: true,
        verification_status: 'approved',
        verification_method:
          !target.verification_method || target.verification_method === 'none'
            ? 'student_id'
            : target.verification_method,
        verification_rejection_reason: null,
        verified_at: target.verified_at || now,
        updated_at: now,
      };
    } else {
      let reason = cleanText(req.body?.reason);
      if (!reason) reason = 'The uploaded Student ID could not be verified.';
      if (reason.length > 500) {
        throw new ApiError(400, 'Keep the rejection reason under 500 characters.');
      }
      updates = {
        is_verified: false,
        verification_status: 'rejected',
        verification_rejection_reason: reason,
        verified_at: null,
        updated_at: now,
      };
    }

    const updated = await profiles.findOneAndUpdate(
      { _id: targetId },
      { $set: updates },
      { returnDocument: 'after', includeResultMetadata: false },
    );
    res.json({ profile: adminProfile(updated) });
  }),
);

export default router;
