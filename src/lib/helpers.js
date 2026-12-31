import {
  FREE_NOTE_REQUEST_CATEGORY,
  MODES,
  PHYSICAL_CATEGORIES,
  RATE_TYPES,
  SEMESTERS,
  TOP_CONTRIBUTOR_THRESHOLD,
  TUTORING_CATEGORY,
} from './constants';

export function cn(...values) {
  return values.filter(Boolean).join(' ');
}

export function formatNumber(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '0';
  return new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(numeric);
}

export function formatPKR(value) {
  return `Rs. ${formatNumber(value)}`;
}

export function formatRelativeTime(value) {
  if (!value) return '';
  const date = new Date(value);
  const time = date.getTime();
  if (Number.isNaN(time)) return '';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSeconds < 45) return 'Just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 7 * 86400) return `${Math.floor(diffSeconds / 86400)}d ago`;

  const now = new Date();
  const sameYear = now.getFullYear() === date.getFullYear();
  return date.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function formatFullDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getFirstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'there';
}

export function splitSubjects(value) {
  return String(value || '')
    .split(',')
    .map((subject) => subject.trim())
    .filter(Boolean);
}

export function getRateTypeLabel(value) {
  return RATE_TYPES.find((option) => option.value === value)?.label || '';
}

export function getModeLabel(value) {
  return MODES.find((option) => option.value === value)?.label || '';
}

export function getRateSuffix(rateType) {
  switch (rateType) {
    case 'per_hour':
      return '/ hour';
    case 'per_session':
      return '/ session';
    case 'crash_course':
      return 'crash course';
    default:
      return '';
  }
}

export function isPhysicalCategory(category) {
  return PHYSICAL_CATEGORIES.includes(category);
}

export function isTutoringCategory(category) {
  return category === TUTORING_CATEGORY;
}

export function isFreeNoteRequest(entity) {
  return (
    entity?.request_kind === 'free_note' ||
    entity?.category === FREE_NOTE_REQUEST_CATEGORY
  );
}

/* ------------------------- Contributor / Study Vault ---------------------- */

export function getContributorPoints(entity) {
  const points = Number(entity?.contributor_points ?? entity ?? 0);
  return Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;
}

export function isTopContributor(entity) {
  return getContributorPoints(entity) >= TOP_CONTRIBUTOR_THRESHOLD;
}

export function pointsToNextBadge(entity) {
  return Math.max(0, TOP_CONTRIBUTOR_THRESHOLD - getContributorPoints(entity));
}

/** 1 → "1st Semester", 8 → "8th Semester" */
export function semesterLabel(semester) {
  const index = Number(semester) - 1;
  return SEMESTERS[index] || (Number.isFinite(index) ? `Semester ${semester}` : '');
}

export function formatFileSize(bytes) {
  const value = Number(bytes || 0);
  if (!value) return '';
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(value / 1024))} KB`;
}

/** Accepts only http(s) URLs — safe for external resource links. */
export function isValidExternalUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return false;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/* ---------------------------- WhatsApp helpers ---------------------------- */

/**
 * Accepts inputs like "+92 300 1234567", "0300-1234567", "923001234567" or
 * "3001234567" and returns the 10-digit national part (e.g. "3001234567").
 */
export function normalizePakMobile(input) {
  let digits = String(input || '').replace(/\D/g, '');
  if (digits.startsWith('0092')) digits = digits.slice(4);
  if (digits.startsWith('92') && digits.length > 10) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length > 10) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/**
 * Formats while typing: "3001234567" → "300 1234567".
 */
export function formatPakInput(input) {
  const national = normalizePakMobile(input);
  if (national.length <= 3) return national;
  return `${national.slice(0, 3)} ${national.slice(3)}`;
}

export function isValidPakMobile(input) {
  return /^3\d{9}$/.test(normalizePakMobile(input));
}

/** Converts any accepted input into the canonical DB format: +923001234567. */
export function toCanonicalPakPhone(input) {
  const national = normalizePakMobile(input);
  return national ? `+92${national}` : '';
}

/** Friendly display: "+92 300 1234567". */
export function displayWhatsapp(input) {
  const national = normalizePakMobile(input);
  if (!national) return '';
  return national.length > 3
    ? `+92 ${national.slice(0, 3)} ${national.slice(3)}`
    : `+92 ${national}`;
}

/** wa.me expects international digits without "+" or spaces: 923001234567. */
export function waDigits(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone, message) {
  const digits = waDigits(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildListingInquiryMessage(listing, ownerName) {
  const priceContext =
    listing.category === TUTORING_CATEGORY && listing.rate_type
      ? `${formatPKR(listing.price)} (${getRateTypeLabel(listing.rate_type)})`
      : formatPKR(listing.price);
  return `Assalam-o-Alaikum ${getFirstName(ownerName)}! I saw your listing "${listing.title}" on CampusBazaar for ${priceContext}. Is it still available?`;
}

export function buildRequestHelpMessage(request) {
  const name = getFirstName(request.owner?.full_name);
  if (isFreeNoteRequest(request)) {
    return `Assalam-o-Alaikum ${name}! I saw your free notes request "${request.title}" on CampusBazaar. I have notes I can share — are you still looking?`;
  }
  return `Assalam-o-Alaikum ${name}! I saw your request "${request.title}" on CampusBazaar (Budget ${formatPKR(request.budget)}). I can help — are you still looking?`;
}

/** WhatsApp intro for the Free-to-Paid bridge under a Study Vault resource. */
export function buildResourceTutorMessage(resource, ownerName) {
  return `Assalam-o-Alaikum ${getFirstName(ownerName)}! I just opened your free resource "${resource.title}" in the CampusBazaar Study Vault. I need help understanding ${resource.course_name} — are you available for a 1-on-1 session or crash course?`;
}

/* ------------------------- Search / storage helpers ----------------------- */

/**
 * PostgREST `.or()` filters are comma/parenthesis delimited, so strip those
 * characters from user input before building the `ilike` search expression.
 */
export function cleanSearchTerm(input) {
  return String(input || '')
    .replace(/[\\%(),*'"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function storagePathFromPublicUrl(url, bucket = 'listing-images') {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = String(url).indexOf(marker);
  if (index === -1) return null;
  return decodeURIComponent(String(url).slice(index + marker.length).split('?')[0]);
}

export function buildSearchFilter(term, columns) {
  const cleaned = cleanSearchTerm(term);
  if (!cleaned) return null;
  return columns.map((column) => `${column}.ilike.%${cleaned}%`).join(',');
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  return error.message || fallback;
}

/* --------------------------- Content moderation --------------------------- */

/**
 * Every listing, request and Study Vault resource is reviewed by an admin
 * before it goes live. Rows created before moderation existed (or preview
 * objects) have no value and are treated as approved.
 */
export const MODERATION_META = {
  pending: {
    label: 'Pending approval',
    shortLabel: 'Pending approval',
    tone: 'bg-saffron-100 text-saffron-800 ring-saffron-200/80',
    dot: 'bg-saffron-500',
    description: 'Only you and admins can see this until it is approved.',
  },
  approved: {
    label: 'Approved',
    shortLabel: 'Live',
    tone: 'bg-brand-50 text-brand-700 ring-brand-200/80',
    dot: 'bg-brand-500',
    description: 'Visible to students on CampusBazaar.',
  },
  rejected: {
    label: 'Rejected',
    shortLabel: 'Not approved',
    tone: 'bg-rose-100 text-rose-700 ring-rose-200/80',
    dot: 'bg-rose-500',
    description: 'Hidden from students. Check the admin note for what to fix.',
  },
};

export function getModerationStatus(entity) {
  const status = entity?.moderation_status;
  return status === 'pending' || status === 'rejected' || status === 'approved'
    ? status
    : 'approved';
}

export function isApprovedContent(entity) {
  return getModerationStatus(entity) === 'approved';
}

export function getModerationMeta(entity) {
  return MODERATION_META[getModerationStatus(entity)] || MODERATION_META.approved;
}
