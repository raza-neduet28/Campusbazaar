/**
 * Convert MongoDB documents (`_id` string UUIDs, snake_case fields) into the
 * JSON shapes the React app consumed from Supabase/PostgREST. Every helper is
 * explicit about the fields it exposes so private columns (password hashes,
 * reset tokens, storage paths, emails, admin flags) can never leak.
 */

function toIso(value) {
  if (!value) return value ?? null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

function idOf(doc) {
  if (!doc) return null;
  return String(doc._id ?? doc.id ?? '');
}

export function publicProfile(doc) {
  if (!doc) return null;
  return {
    id: idOf(doc),
    full_name: doc.full_name || '',
    university: doc.university ?? null,
    department: doc.department ?? null,
    semester: doc.semester ?? null,
    is_verified: Boolean(doc.is_verified),
    rating_average: Number(doc.rating_average || 0),
    rating_count: Number(doc.rating_count || 0),
    contributor_points: Number(doc.contributor_points || 0),
    created_at: toIso(doc.created_at),
  };
}

export function selfProfile(doc) {
  if (!doc) return null;
  return {
    id: idOf(doc),
    email: doc.email || '',
    full_name: doc.full_name || '',
    university: doc.university ?? null,
    department: doc.department ?? null,
    semester: doc.semester ?? null,
    whatsapp: doc.whatsapp ?? null,
    onboarding_completed: Boolean(doc.onboarding_completed),
    is_verified: Boolean(doc.is_verified),
    verification_status: doc.verification_status || 'none',
    verification_method: doc.verification_method || 'none',
    id_card_path: doc.id_card_path ?? null,
    verification_rejection_reason: doc.verification_rejection_reason ?? null,
    verified_at: toIso(doc.verified_at),
    is_admin: Boolean(doc.is_admin),
    rating_average: Number(doc.rating_average || 0),
    rating_count: Number(doc.rating_count || 0),
    contributor_points: Number(doc.contributor_points || 0),
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at),
  };
}

export function adminProfile(doc) {
  if (!doc) return null;
  return {
    ...selfProfile(doc),
    email: doc.email || '',
    is_admin: Boolean(doc.is_admin),
  };
}

/** Owner relation embedded in list responses (matches Home/Tutors/Requests/Vault selects). */
export function ownerSummary(doc, { includeWhatsapp = false } = {}) {
  if (!doc) return null;
  const owner = {
    id: idOf(doc),
    full_name: doc.full_name || '',
    university: doc.university ?? null,
    is_verified: Boolean(doc.is_verified),
    rating_average: Number(doc.rating_average || 0),
    rating_count: Number(doc.rating_count || 0),
    contributor_points: Number(doc.contributor_points || 0),
  };
  if (includeWhatsapp) owner.whatsapp = doc.whatsapp ?? null;
  return owner;
}

/** Full owner relation used by the listing/request detail pages. */
export function ownerDetail(doc) {
  if (!doc) return null;
  return {
    id: idOf(doc),
    full_name: doc.full_name || '',
    university: doc.university ?? null,
    department: doc.department ?? null,
    semester: doc.semester ?? null,
    is_verified: Boolean(doc.is_verified),
    verification_status: doc.verification_status || 'none',
    whatsapp: doc.whatsapp ?? null,
    rating_average: Number(doc.rating_average || 0),
    rating_count: Number(doc.rating_count || 0),
    contributor_points: Number(doc.contributor_points || 0),
    created_at: toIso(doc.created_at),
  };
}

export function listingOut(doc, owner = undefined) {
  if (!doc) return null;
  const out = {
    id: idOf(doc),
    user_id: doc.user_id,
    title: doc.title,
    description: doc.description,
    category: doc.category,
    university: doc.university,
    price: Number(doc.price || 0),
    image_url: doc.image_url ?? null,
    subjects_taught: doc.subjects_taught ?? null,
    rate_type: doc.rate_type ?? null,
    mode: doc.mode ?? null,
    offers_free_demo: Boolean(doc.offers_free_demo),
    status: doc.status,
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at),
  };
  if (owner !== undefined) out.owner = owner;
  return out;
}

export function requestOut(doc, owner = undefined) {
  if (!doc) return null;
  const out = {
    id: idOf(doc),
    user_id: doc.user_id,
    title: doc.title,
    description: doc.description,
    category: doc.category,
    university: doc.university,
    budget: Number(doc.budget || 0),
    image_url: doc.image_url ?? null,
    subjects_taught: doc.subjects_taught ?? null,
    rate_type: doc.rate_type ?? null,
    mode: doc.mode ?? null,
    request_kind: doc.request_kind || 'paid',
    status: doc.status,
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at),
  };
  if (owner !== undefined) out.owner = owner;
  return out;
}

export function resourceOut(doc, uploader = undefined) {
  if (!doc) return null;
  const out = {
    id: idOf(doc),
    title: doc.title,
    description: doc.description || '',
    university: doc.university,
    department: doc.department,
    semester: Number(doc.semester),
    course_name: doc.course_name,
    resource_type: doc.resource_type,
    file_or_link_url: doc.file_or_link_url,
    is_external_link: Boolean(doc.is_external_link),
    downloads_count: Number(doc.downloads_count || 0),
    uploaded_by: doc.uploaded_by,
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at),
  };
  if (uploader !== undefined) out.uploader = uploader;
  return out;
}

export function reviewOut(doc, reviewer = undefined) {
  if (!doc) return null;
  const out = {
    id: idOf(doc),
    rating: Number(doc.rating),
    comment: doc.comment,
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at),
    reviewer_id: doc.reviewer_id,
    reviewee_id: doc.reviewee_id,
  };
  if (reviewer !== undefined) out.reviewer = reviewer;
  return out;
}

/** Shape used by the auth endpoints (`user` mirrors the old Supabase auth user). */
export function authUser(doc) {
  return {
    id: idOf(doc),
    email: doc.email || '',
    user_metadata: { full_name: doc.full_name || '' },
  };
}
