export const UNIVERSITIES = ['NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria', 'Other'];
export const RESOURCE_UNIVERSITIES = ['NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria'];

export const MARKETPLACE_CATEGORIES = [
  'Used Books',
  'Lab & Engineering Kits',
  'Tech & Hostel',
  'Short-Term Rent',
  'Campus Services',
];

export const TUTORING_CATEGORY = 'Peer Tutoring';
export const PAID_CATEGORIES = [...MARKETPLACE_CATEGORIES, TUTORING_CATEGORY];
export const FREE_NOTE_REQUEST_CATEGORY = 'Free Notes';
export const REQUEST_CATEGORIES = [
  ...MARKETPLACE_CATEGORIES,
  TUTORING_CATEGORY,
  FREE_NOTE_REQUEST_CATEGORY,
];
export const LEGACY_DIGITAL_CATEGORY = 'Digital Notes & Past Papers';
export const LISTING_CATEGORIES = [...PAID_CATEGORIES, LEGACY_DIGITAL_CATEGORY];
export const ALL_REQUEST_CATEGORIES = [...REQUEST_CATEGORIES, LEGACY_DIGITAL_CATEGORY];

export const RESOURCE_TYPES = [
  'Note',
  'Past Paper',
  'Lecture Slides',
  'Lab Manual',
  'YouTube Playlist',
];

export const RATE_TYPES = ['per_hour', 'per_session', 'crash_course'];
export const MODES = ['online', 'on_campus', 'both'];

export const SEMESTERS = [
  '1st Semester',
  '2nd Semester',
  '3rd Semester',
  '4th Semester',
  '5th Semester',
  '6th Semester',
  '7th Semester',
  '8th Semester',
  'Graduated',
];

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PDF_MIME = 'application/pdf';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_RESOURCE_BYTES = 10 * 1024 * 1024;

export const CONTRIBUTOR_POINTS_PER_UPLOAD = 10;
export const TOP_CONTRIBUTOR_THRESHOLD = 30;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const EDU_EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.edu\.pk$/;
export const WHATSAPP_PATTERN = /^\+92\d{10}$/;
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(normalizeEmail(value));
}

export function isEduEmail(value) {
  return EDU_EMAIL_PATTERN.test(normalizeEmail(value));
}

export function isValidExternalUrl(value) {
  const raw = String(value || '').trim();
  if (!raw || raw.length > 2000) return false;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function cleanText(value) {
  return String(value ?? '').trim();
}

export function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Clean a search term the same way the old PostgREST filter helper did. */
export function cleanSearchTerm(input) {
  return String(input || '')
    .replace(/[\\%(),*'"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function parseLimit(value, fallback = 60, max = 100) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, max);
}

export function parseIntInRange(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

export function isValidUuid(value) {
  return UUID_PATTERN.test(String(value || ''));
}

export function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}
