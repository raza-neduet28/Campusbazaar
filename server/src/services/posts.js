import { collections } from '../db.js';
import { isOwnedPath } from '../storage.js';
import { ApiError } from '../utils/http.js';
import { ownerSummary } from '../utils/serialize.js';
import {
  ALL_REQUEST_CATEGORIES,
  FREE_NOTE_REQUEST_CATEGORY,
  LISTING_CATEGORIES,
  MODES,
  RATE_TYPES,
  UNIVERSITIES,
  cleanSearchTerm,
  cleanText,
  escapeRegex,
  isPlainObject,
  isValidExternalUrl,
  parseLimit,
} from '../utils/validate.js';

export const MAX_PRICE = 99_999_999;

export function searchRegex(value) {
  const cleaned = cleanSearchTerm(value);
  if (!cleaned) return null;
  return new RegExp(escapeRegex(cleaned), 'i');
}

export function parseSort(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export { parseLimit };

export function parsePrice(value, label = 'Amount') {
  const numeric = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (
    typeof numeric !== 'number' ||
    !Number.isFinite(numeric) ||
    !Number.isInteger(numeric) ||
    numeric < 0 ||
    numeric > MAX_PRICE
  ) {
    throw new ApiError(400, `${label} must be a whole number between 0 and ${MAX_PRICE}.`);
  }
  return numeric;
}

function parseTitle(value) {
  const title = cleanText(value);
  if (title.length < 5) throw new ApiError(400, 'Give your post a clear title (at least 5 characters).');
  if (title.length > 100) throw new ApiError(400, 'Keep the title under 100 characters.');
  return title;
}

function parseDescription(value) {
  const description = cleanText(value);
  if (description.length < 10) {
    throw new ApiError(400, 'Add a little more detail (at least 10 characters).');
  }
  if (description.length > 2000) {
    throw new ApiError(400, 'Keep the description under 2,000 characters.');
  }
  return description;
}

function parseUniversity(value) {
  if (!UNIVERSITIES.includes(value)) throw new ApiError(400, 'Choose a valid university.');
  return value;
}

function parseTutoringFields(body, category) {
  if (category !== 'Peer Tutoring') {
    return { subjects_taught: null, rate_type: null, mode: null };
  }
  const subjects = cleanText(body.subjects_taught);
  if (subjects.length < 2) throw new ApiError(400, 'List at least one subject.');
  if (subjects.length > 160) throw new ApiError(400, 'Keep subjects under 160 characters.');
  if (!RATE_TYPES.includes(body.rate_type)) throw new ApiError(400, 'Choose a valid rate type.');
  if (!MODES.includes(body.mode)) throw new ApiError(400, 'Choose a valid session mode.');
  return { subjects_taught: subjects, rate_type: body.rate_type, mode: body.mode };
}

function parseImageFields(body, userId) {
  const raw = body.image_url;
  if (raw === undefined || raw === null || raw === '') {
    return { image_url: null, image_path: null };
  }
  if (typeof raw !== 'string' || raw.length > 2000 || !isValidExternalUrl(raw)) {
    throw new ApiError(400, 'Image URL is not valid.');
  }
  let imagePath = null;
  if (body.image_path !== undefined && body.image_path !== null && body.image_path !== '') {
    if (typeof body.image_path !== 'string' || !isOwnedPath('listing-images', userId, body.image_path)) {
      throw new ApiError(400, 'Invalid image upload reference.');
    }
    imagePath = body.image_path;
  }
  return { image_url: raw, image_path: imagePath };
}

export function validateListingInput(body, userId) {
  if (!isPlainObject(body)) throw new ApiError(400, 'Invalid request body.');
  const category = cleanText(body.category);
  if (!LISTING_CATEGORIES.includes(category)) throw new ApiError(400, 'Choose a valid category.');

  return {
    title: parseTitle(body.title),
    description: parseDescription(body.description),
    category,
    university: parseUniversity(body.university),
    price: parsePrice(body.price, 'Price'),
    ...parseTutoringFields(body, category),
    offers_free_demo: category === 'Peer Tutoring' ? Boolean(body.offers_free_demo) : false,
    ...parseImageFields(body, userId),
  };
}

export function validateRequestInput(body, userId) {
  if (!isPlainObject(body)) throw new ApiError(400, 'Invalid request body.');

  const categoryRaw = cleanText(body.category);
  const kindRaw = body.request_kind === undefined || body.request_kind === null || body.request_kind === ''
    ? null
    : body.request_kind;
  if (kindRaw !== null && kindRaw !== 'paid' && kindRaw !== 'free_note') {
    throw new ApiError(400, 'Choose a valid request type.');
  }

  const isFreeNote = kindRaw === 'free_note' || categoryRaw === FREE_NOTE_REQUEST_CATEGORY;
  let category;
  let requestKind;
  let budget;

  if (isFreeNote) {
    if (categoryRaw && categoryRaw !== FREE_NOTE_REQUEST_CATEGORY) {
      throw new ApiError(400, 'Free note requests must use the Free Notes category.');
    }
    category = FREE_NOTE_REQUEST_CATEGORY;
    requestKind = 'free_note';
    budget = 0;
  } else {
    if (!ALL_REQUEST_CATEGORIES.includes(categoryRaw) || categoryRaw === FREE_NOTE_REQUEST_CATEGORY) {
      throw new ApiError(400, 'Choose a valid category.');
    }
    category = categoryRaw;
    requestKind = 'paid';
    budget = parsePrice(body.budget, 'Budget');
  }

  return {
    title: parseTitle(body.title),
    description: parseDescription(body.description),
    category,
    university: parseUniversity(body.university),
    budget,
    request_kind: requestKind,
    ...parseTutoringFields(body, category),
    ...parseImageFields(body, userId),
  };
}

/**
 * Look up the owner/uploader/reviewer profiles referenced by a list of rows
 * and serialize each row with the embedded relation.
 */
export async function serializeWithProfiles(docs, field, serializer, { includeWhatsapp = false } = {}) {
  if (docs.length === 0) return [];
  const { profiles } = collections();
  const ids = [...new Set(docs.map((doc) => doc[field]).filter(Boolean))];
  const people = ids.length ? await profiles.find({ _id: { $in: ids } }).toArray() : [];
  const byId = new Map(
    people.map((person) => [String(person._id), ownerSummary(person, { includeWhatsapp })]),
  );
  return docs.map((doc) => serializer(doc, byId.get(String(doc[field])) || null));
}
