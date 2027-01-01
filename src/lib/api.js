import { supabase } from './supabase';

/**
 * Optional FastAPI backend client.
 *
 * When VITE_API_URL is set (for example https://campus-api.example.com), the
 * React pages send their database work to the FastAPI service in `backend/`.
 * When it is empty, every page keeps using its original Supabase client calls,
 * so the live Vercel deployment never depends on the API being deployed first.
 *
 * Auth and file uploads always stay on Supabase.
 */
const rawBaseUrl = String(import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');
const looksLikePlaceholder =
  !rawBaseUrl || rawBaseUrl.includes('your-api-host') || rawBaseUrl.includes('your-project-ref');

export const API_BASE_URL = looksLikePlaceholder ? '' : rawBaseUrl;
export const isApiEnabled = Boolean(API_BASE_URL);

// Accept either https://host or https://host/api/v1 as VITE_API_URL.
const API_ROOT = isApiEnabled
  ? API_BASE_URL.endsWith('/api/v1')
    ? API_BASE_URL
    : `${API_BASE_URL}/api/v1`
  : '';

export class ApiError extends Error {
  constructor(message, status = 0, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function getAccessToken() {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

function buildUrl(path, query) {
  const target = `${API_ROOT}${path.startsWith('/') ? path : `/${path}`}`;
  // Also accept a relative VITE_API_URL like "/api" (same-origin deployments).
  const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
  const url = new URL(target, base);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      url.searchParams.set(key, typeof value === 'boolean' ? String(value) : String(value));
    });
  }
  return url.toString();
}

export async function apiRequest(path, { method = 'GET', body, query, signal, token } = {}) {
  if (!isApiEnabled) {
    throw new ApiError('The CampusBazaar API is not configured.', 0, 'not_configured');
  }

  const accessToken = token === undefined ? await getAccessToken() : token;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError(
      'Could not reach the CampusBazaar server. Check your connection and try again.',
      0,
      'network_error',
    );
  }

  let payload = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const detail = payload?.detail;
    const message =
      typeof detail === 'string' && detail.trim()
        ? detail
        : Array.isArray(detail)
          ? 'Please check the details you entered and try again.'
          : `Request failed (${response.status}). Please try again.`;
    throw new ApiError(message, response.status, payload?.code || 'http_error');
  }

  return payload;
}

export const api = {
  get: (path, query, options = {}) => apiRequest(path, { ...options, method: 'GET', query }),
  post: (path, body, options = {}) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options = {}) => apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options = {}) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options = {}) => apiRequest(path, { ...options, method: 'DELETE' }),
};

/* ------------------------------------------------------------------------- */
/* Domain helpers: return Supabase-like { data, error, count? } objects so    */
/* pages can swap between the API and the original Supabase query with a     */
/* single branch.                                                             */
/* ------------------------------------------------------------------------- */

async function run(request) {
  try {
    return { data: await request(), error: null };
  } catch (error) {
    return { data: null, error };
  }
}

async function runList(request) {
  try {
    const payload = await request();
    return {
      data: Array.isArray(payload?.items) ? payload.items : [],
      count: typeof payload?.total === 'number' ? payload.total : 0,
      error: null,
    };
  } catch (error) {
    return { data: null, count: null, error };
  }
}

/* --------------------------------- Profiles ------------------------------- */

export const apiGetMyProfile = () => run(() => api.get('/profiles/me'));

export const apiUpdateMyProfile = (payload) =>
  run(() => api.patch('/profiles/me', payload));

export const apiSubmitStudentId = (storagePath) =>
  run(() => api.post('/profiles/me/student-id', { storage_path: storagePath }));

export async function apiGetMyPosts() {
  try {
    const data = await api.get('/profiles/me/posts');
    return {
      data: {
        listings: data?.listings || [],
        requests: data?.requests || [],
        resources: data?.resources || [],
      },
      error: null,
    };
  } catch (error) {
    return { data: null, error };
  }
}

export async function apiGetPublicProfile(userId) {
  try {
    return { data: await api.get(`/profiles/${encodeURIComponent(userId)}/public`), error: null };
  } catch (error) {
    // Mirrors `.maybeSingle()`: a missing profile is not an error state.
    if (error?.status === 404) return { data: null, error: null };
    return { data: null, error };
  }
}

export async function apiGetPublicOverview(userId) {
  try {
    const data = await api.get(`/profiles/${encodeURIComponent(userId)}/overview`);
    return {
      data: {
        profile: data?.profile || null,
        listings: data?.listings || [],
        resources: data?.resources || [],
      },
      error: null,
    };
  } catch (error) {
    if (error?.status === 404) return { data: null, error: null };
    return { data: null, error };
  }
}

/* --------------------------------- Listings ------------------------------- */

export const apiListListings = (query) => runList(() => api.get('/listings', query));

export async function apiGetListing(listingId) {
  try {
    return { data: await api.get(`/listings/${encodeURIComponent(listingId)}`), error: null };
  } catch (error) {
    // Mirrors `.maybeSingle()`: RLS-hidden or missing rows look "not found".
    if (error?.status === 404) return { data: null, error: null };
    return { data: null, error };
  }
}

export const apiCreateListing = (payload) => run(() => api.post('/listings', payload));

export const apiUpdateListingStatus = (listingId, status) =>
  run(() => api.patch(`/listings/${encodeURIComponent(listingId)}/status`, { status }));

export const apiDeleteListing = (listingId) =>
  run(() => api.delete(`/listings/${encodeURIComponent(listingId)}`));

export async function apiGetTutorBridge(uploaderId) {
  try {
    const payload = await api.get(`/listings/tutor-bridge/${encodeURIComponent(uploaderId)}`);
    return { data: payload?.listing ? [payload.listing] : [], error: null };
  } catch (error) {
    return { data: null, error };
  }
}

/* --------------------------------- Requests ------------------------------- */

export const apiListRequests = (query) => runList(() => api.get('/requests', query));

export async function apiGetRequest(requestId) {
  try {
    return { data: await api.get(`/requests/${encodeURIComponent(requestId)}`), error: null };
  } catch (error) {
    if (error?.status === 404) return { data: null, error: null };
    return { data: null, error };
  }
}

export const apiCreateRequest = (payload) => run(() => api.post('/requests', payload));

export const apiUpdateRequestStatus = (requestId, status) =>
  run(() => api.patch(`/requests/${encodeURIComponent(requestId)}/status`, { status }));

export const apiDeleteRequest = (requestId) =>
  run(() => api.delete(`/requests/${encodeURIComponent(requestId)}`));

/* --------------------------------- Resources ------------------------------ */

export const apiListResources = (query = {}) =>
  runList(() => api.get('/resources', { limit: 300, ...query }));

export const apiGetResource = (resourceId) =>
  run(() => api.get(`/resources/${encodeURIComponent(resourceId)}`));

export const apiCreateResource = (payload) => run(() => api.post('/resources', payload));

export const apiDeleteResource = (resourceId) =>
  run(() => api.delete(`/resources/${encodeURIComponent(resourceId)}`));

export async function apiIncrementDownloads(resourceId) {
  try {
    const payload = await api.post(`/resources/${encodeURIComponent(resourceId)}/download`);
    return {
      data: typeof payload?.downloads_count === 'number' ? payload.downloads_count : null,
      error: null,
    };
  } catch (error) {
    return { data: null, error };
  }
}

/* ---------------------------------- Reviews ------------------------------- */

export async function apiListReviews(revieweeId) {
  try {
    const payload = await api.get('/reviews', { reviewee_id: revieweeId });
    return { data: payload?.items || [], error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export const apiUpsertReview = (payload) => run(() => api.put('/reviews', payload));

/* ----------------------------------- Admin -------------------------------- */

export async function apiAdminListProfiles() {
  try {
    const payload = await api.get('/admin/profiles', { limit: 500 });
    return { data: payload?.items || [], error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export const apiAdminReviewVerification = (userId, { approve, reason = null }) =>
  run(() =>
    api.post(`/admin/verifications/${encodeURIComponent(userId)}/review`, {
      approve: Boolean(approve),
      reason,
    }),
  );

export async function apiAdminListContent() {
  try {
    const payload = await api.get('/admin/content', { limit: 200 });
    return { data: payload?.items || [], error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export const apiAdminModerateContent = (kind, contentId, { moderationStatus, moderationNote = null }) =>
  run(() =>
    api.patch(`/admin/content/${kind}/${encodeURIComponent(contentId)}/moderation`, {
      moderation_status: moderationStatus,
      moderation_note: moderationStatus === 'rejected' ? moderationNote : null,
    }),
  );
