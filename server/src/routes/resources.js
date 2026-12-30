import crypto from 'node:crypto';
import { Router } from 'express';
import { collections } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { parseLimit, parseSort, serializeWithProfiles } from '../services/posts.js';
import { isOwnedPath, removeFile } from '../storage.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { ownerSummary, resourceOut } from '../utils/serialize.js';
import {
  RESOURCE_TYPES,
  RESOURCE_UNIVERSITIES,
  cleanText,
  isPlainObject,
  isValidExternalUrl,
} from '../utils/validate.js';

const router = Router();

const SORTS = {
  newest: { created_at: -1 },
  popular: { downloads_count: -1, created_at: -1 },
};

const CONTRIBUTOR_POINTS_PER_UPLOAD = 10;

function validateResourceInput(body, userId) {
  if (!isPlainObject(body)) throw new ApiError(400, 'Invalid request body.');

  const title = cleanText(body.title);
  if (title.length < 3 || title.length > 120) {
    throw new ApiError(400, 'Title must be between 3 and 120 characters.');
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 2000) {
    throw new ApiError(400, 'Keep the description under 2,000 characters.');
  }

  if (!RESOURCE_UNIVERSITIES.includes(body.university)) {
    throw new ApiError(400, 'Choose a valid university.');
  }

  const department = cleanText(body.department);
  if (department.length < 2 || department.length > 80) {
    throw new ApiError(400, 'Department must be between 2 and 80 characters.');
  }

  const semester = Number(body.semester);
  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    throw new ApiError(400, 'Choose a semester (1–8).');
  }

  const courseName = cleanText(body.course_name);
  if (courseName.length < 2 || courseName.length > 100) {
    throw new ApiError(400, 'Course name must be between 2 and 100 characters.');
  }

  if (!RESOURCE_TYPES.includes(body.resource_type)) {
    throw new ApiError(400, 'Choose a valid resource type.');
  }

  const isExternal = Boolean(body.is_external_link);
  const url = cleanText(body.file_or_link_url);
  if (url.length < 3 || url.length > 2000 || !isValidExternalUrl(url)) {
    throw new ApiError(400, 'Enter a valid file or link URL.');
  }

  let filePath = null;
  if (!isExternal && body.file_path !== undefined && body.file_path !== null && body.file_path !== '') {
    if (typeof body.file_path !== 'string' || !isOwnedPath('study-resources', userId, body.file_path)) {
      throw new ApiError(400, 'Invalid file upload reference.');
    }
    filePath = body.file_path;
  }

  return {
    title,
    description,
    university: body.university,
    department,
    semester,
    course_name: courseName,
    resource_type: body.resource_type,
    file_or_link_url: url,
    is_external_link: isExternal,
    file_path: filePath,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { resources } = collections();
    const query = req.query || {};
    const filter = {};
    if (query.uploaded_by) filter.uploaded_by = String(query.uploaded_by);
    if (query.university) filter.university = String(query.university);
    if (query.department) filter.department = String(query.department);
    if (query.semester !== undefined && query.semester !== '') {
      const semester = Number(query.semester);
      if (Number.isInteger(semester)) filter.semester = semester;
    }
    if (query.course_name) filter.course_name = String(query.course_name);
    if (query.resource_type) filter.resource_type = String(query.resource_type);

    const sort = SORTS[parseSort(query.sort, Object.keys(SORTS), 'newest')];
    const limit = parseLimit(query.limit, 300, 500);
    const offset = Math.max(0, Number.parseInt(query.offset, 10) || 0);

    const [docs, total] = await Promise.all([
      resources.find(filter).sort(sort).skip(offset).limit(limit).toArray(),
      resources.countDocuments(filter),
    ]);
    const data = await serializeWithProfiles(docs, 'uploaded_by', resourceOut, {
      includeWhatsapp: true,
    });
    res.json({ data, total });
  }),
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const fields = validateResourceInput(req.body, req.userId);
    const now = new Date();
    const doc = {
      _id: crypto.randomUUID(),
      ...fields,
      downloads_count: 0,
      uploaded_by: req.userId,
      created_at: now,
      updated_at: now,
    };

    const { resources, profiles } = collections();
    await resources.insertOne(doc);
    await profiles.updateOne({ _id: req.userId }, { $inc: { contributor_points: CONTRIBUTOR_POINTS_PER_UPLOAD } });

    const uploader = await profiles.findOne({ _id: req.userId });
    res.status(201).json(
      resourceOut(doc, uploader ? ownerSummary(uploader, { includeWhatsapp: true }) : null),
    );
  }),
);

router.post(
  '/:id/download',
  asyncHandler(async (req, res) => {
    const { resources } = collections();
    const updated = await resources.findOneAndUpdate(
      { _id: String(req.params.id || '') },
      { $inc: { downloads_count: 1 } },
      { returnDocument: 'after', includeResultMetadata: false },
    );
    if (!updated) throw new ApiError(404, 'Resource not found.');
    res.json({ downloads_count: Number(updated.downloads_count || 0) });
  }),
);

router.get(
  '/:id/tutor',
  asyncHandler(async (req, res) => {
    const { resources, listings } = collections();
    const resource = await resources.findOne({ _id: String(req.params.id || '') });
    if (!resource) throw new ApiError(404, 'Resource not found.');

    const listing = await listings.findOne(
      { user_id: resource.uploaded_by, category: 'Peer Tutoring', status: 'active' },
      {
        sort: { created_at: -1 },
        projection: {
          _id: 1,
          title: 1,
          price: 1,
          rate_type: 1,
          offers_free_demo: 1,
          status: 1,
        },
      },
    );

    res.json({
      listing: listing
        ? {
            id: String(listing._id),
            title: listing.title,
            price: Number(listing.price || 0),
            rate_type: listing.rate_type ?? null,
            offers_free_demo: Boolean(listing.offers_free_demo),
            status: listing.status,
          }
        : null,
    });
  }),
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { resources, profiles } = collections();
    const doc = await resources.findOne({ _id: String(req.params.id || '') });
    if (!doc) throw new ApiError(404, 'Resource not found.');
    if (doc.uploaded_by !== req.userId && !req.profile.is_admin) {
      throw new ApiError(403, 'You can only delete your own resources.');
    }

    await resources.deleteOne({ _id: doc._id });
    await profiles.updateOne(
      { _id: doc.uploaded_by },
      [
        {
          $set: {
            contributor_points: {
              $cond: [
                { $gte: ['$contributor_points', CONTRIBUTOR_POINTS_PER_UPLOAD] },
                { $subtract: ['$contributor_points', CONTRIBUTOR_POINTS_PER_UPLOAD] },
                0,
              ],
            },
            updated_at: new Date(),
          },
        },
      ],
    );
    if (doc.file_path) await removeFile(doc.file_path);
    res.json({ ok: true, id: String(doc._id) });
  }),
);

export default router;
