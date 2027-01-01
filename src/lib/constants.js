export const UNIVERSITIES = ['NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria', 'Other'];

export const UNIVERSITY_NAMES = {
  NED: 'NED University of Engineering & Technology',
  KU: 'University of Karachi',
  SSUET: 'Sir Syed University of Engineering & Technology',
  FAST: 'FAST — National University of Computer & Emerging Sciences',
  IBA: 'Institute of Business Administration',
  Bahria: 'Bahria University',
  Other: 'Other university / institute',
};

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

/* ----------------------------- Marketplace -------------------------------- */

/** Paid Marketplace feed — physical items + campus services (no tutors/notes). */
export const MARKETPLACE_CATEGORIES = [
  'Used Books',
  'Lab & Engineering Kits',
  'Tech & Hostel',
  'Short-Term Rent',
  'Campus Services',
];

/** Physical hand-to-hand categories (shows the meet-in-person safety tip). */
export const PHYSICAL_CATEGORIES = [
  'Used Books',
  'Lab & Engineering Kits',
  'Short-Term Rent',
  'Tech & Hostel',
];

/** Display-only label overrides. Underlying values stay unchanged for existing rows. */
export const CATEGORY_LABELS = {
  'Tech & Hostel': 'Tech & Gadgets',
};

export function getCategoryLabel(category) {
  return CATEGORY_LABELS[category] || category;
}

export const TUTORING_CATEGORY = 'Peer Tutoring';

/** Categories a student can pick when selling / offering a paid listing. */
export const PAID_CATEGORIES = [...MARKETPLACE_CATEGORIES, TUTORING_CATEGORY];

/** Wanted Board: paid requests + free note requests. */
export const FREE_NOTE_REQUEST_CATEGORY = 'Free Notes';
export const REQUEST_CATEGORIES = [
  ...MARKETPLACE_CATEGORIES,
  TUTORING_CATEGORY,
  FREE_NOTE_REQUEST_CATEGORY,
];

/** Legacy paid-notes category — kept only so old rows still render. */
export const LEGACY_DIGITAL_CATEGORY = 'Digital Notes & Past Papers';

export const REQUEST_KINDS = [
  { value: 'paid', label: 'Paid Item / Tutor Request' },
  { value: 'free_note', label: 'Free Note Request' },
];

/* ------------------------------ Study Vault ------------------------------- */

/** Universities allowed for Study Vault resources (matches DB CHECK). */
export const RESOURCE_UNIVERSITIES = ['NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria'];

export const DEPARTMENTS = [
  'Computer Science',
  'Software Engineering',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Business Administration',
  'Chemistry',
];

export const RESOURCE_TYPES = [
  'Note',
  'Past Paper',
  'Lecture Slides',
  'Lab Manual',
  'YouTube Playlist',
];

export const SEMESTER_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];

export const RESOURCE_BUCKET = 'study-resources';
export const MAX_RESOURCE_BYTES = 10 * 1024 * 1024;
export const RESOURCE_FILE_TYPES = ['application/pdf'];

export const CONTRIBUTOR_POINTS_PER_UPLOAD = 10;
export const TOP_CONTRIBUTOR_THRESHOLD = 30;

export const RESOURCE_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'popular', label: 'Most downloaded' },
];

/* ------------------------------- Shared ----------------------------------- */

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

export const RATE_TYPES = [
  { value: 'per_hour', label: 'Per Hour' },
  { value: 'per_session', label: 'Per Session' },
  { value: 'crash_course', label: 'Crash Course' },
];

export const MODES = [
  { value: 'online', label: 'Online' },
  { value: 'on_campus', label: 'On-Campus' },
  { value: 'both', label: 'Both (Online & On-Campus)' },
];

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const LISTING_IMAGE_BUCKET = 'listing-images';
export const ID_CARD_BUCKET = 'id-cards';

export const WHATSAPP_PREFIX = '+92';
