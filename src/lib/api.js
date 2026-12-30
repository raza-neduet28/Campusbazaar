/**
 * CampusBazaar REST API client.
 *
 * Talks to the Node/Express + MongoDB backend in `server/`. The JWT for the
 * signed-in student is kept in localStorage and attached as a Bearer token.
 * When the token is set, cleared or rejected the `AUTH_EVENT` window event is
 * fired so AuthContext can re-sync without a page reload.
 */

const rawBase = String(import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');

export const API_URL = rawBase || 'http://localhost:5000';

export const isApiConfigured = Boolean(
  rawBase && /^https?:\/\//i.test(rawBase) && !rawBase.includes('your-api'),
);

const TOKEN_KEY = 'campusbazaar.auth.token';
export const AUTH_EVENT = 'campusbazaar:auth-change';

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function notifyAuthChange(detail = {}) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail }));
  } catch {
    // CustomEvent is unavailable in some test environments — ignore.
  }
}

function saveToken(token) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private-mode storage failures just mean the session is not persisted.
  }
  notifyAuthChange({ token: token || null });
}

export function clearSession() {
  saveToken('');
}

function buildQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) return;
    if (Array.isArray(value)) {
      const items = value.filter((item) => item !== undefined && item !== null && item !== '');
      if (items.length > 0) search.set(key, items.join(','));
      return;
    }
    search.set(key, value === true ? 'true' : String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

async function request(
  path,
  { method = 'GET', body, auth = true, allow404 = false, signal } = {},
) {
  if (!isApiConfigured) {
    throw new Error('The CampusBazaar API URL (VITE_API_URL) is not configured.');
  }

  const headers = { Accept: 'application/json' };
  const token = auth ? getToken() : '';
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { method, headers, body: payload, signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error('Failed to fetch. Check your internet connection and try again.');
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    data = text ? { error: text } : null;
  }

  if (allow404 && response.status === 404) return null;

  if (!response.ok) {
    const message =
      data?.error || data?.message || `Request failed with status ${response.status}.`;
    // An expired/invalid token on an authenticated call signs the user out.
    if (response.status === 401 && token) {
      saveToken('');
    }
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

function applySession(data) {
  if (data?.token) saveToken(data.token);
  return data;
}

export const api = {
  auth: {
    async signup({ email, password, fullName }) {
      const data = await request('/api/auth/signup', {
        method: 'POST',
        auth: false,
        body: { email, password, full_name: fullName },
      });
      return applySession(data);
    },
    async login({ email, password }) {
      const data = await request('/api/auth/login', {
        method: 'POST',
        auth: false,
        body: { email, password },
      });
      return applySession(data);
    },
    me() {
      return request('/api/auth/me');
    },
    forgotPassword(email) {
      return request('/api/auth/forgot-password', {
        method: 'POST',
        auth: false,
        body: { email },
      });
    },
    async resetPassword({ token, password }) {
      const data = await request('/api/auth/reset-password', {
        method: 'POST',
        auth: false,
        body: { token, password },
      });
      return applySession(data);
    },
    signOut() {
      const token = getToken();
      clearSession();
      if (!token) return Promise.resolve({ ok: true });
      return request('/api/auth/signout', { method: 'POST' }).catch(() => ({ ok: true }));
    },
  },

  profiles: {
    me() {
      return request('/api/profiles/me');
    },
    updateMe(payload) {
      return request('/api/profiles/me', { method: 'PATCH', body: payload });
    },
    getPublic(id) {
      return request(`/api/profiles/${encodeURIComponent(id)}`, {
        auth: false,
        allow404: true,
      });
    },
    submitStudentId(file) {
      const form = new FormData();
      form.append('file', file);
      return request('/api/profiles/me/student-id', { method: 'POST', body: form });
    },
  },

  listings: {
    list(params = {}) {
      return request(`/api/listings${buildQuery(params)}`, { auth: false });
    },
    get(id) {
      return request(`/api/listings/${encodeURIComponent(id)}`, {
        auth: false,
        allow404: true,
      });
    },
    create(payload) {
      return request('/api/listings', { method: 'POST', body: payload });
    },
    updateStatus(id, status) {
      return request(`/api/listings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { status },
      });
    },
    remove(id) {
      return request(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  requests: {
    list(params = {}) {
      return request(`/api/requests${buildQuery(params)}`, { auth: false });
    },
    get(id) {
      return request(`/api/requests/${encodeURIComponent(id)}`, {
        auth: false,
        allow404: true,
      });
    },
    create(payload) {
      return request('/api/requests', { method: 'POST', body: payload });
    },
    updateStatus(id, status) {
      return request(`/api/requests/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { status },
      });
    },
    remove(id) {
      return request(`/api/requests/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  resources: {
    list(params = {}) {
      return request(`/api/resources${buildQuery(params)}`, { auth: false });
    },
    create(payload) {
      return request('/api/resources', { method: 'POST', body: payload });
    },
    remove(id) {
      return request(`/api/resources/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async incrementDownload(id) {
      const data = await request(`/api/resources/${encodeURIComponent(id)}/download`, {
        method: 'POST',
        auth: false,
      });
      return typeof data?.downloads_count === 'number' ? data.downloads_count : null;
    },
    async tutorListing(id) {
      const data = await request(`/api/resources/${encodeURIComponent(id)}/tutor`, {
        auth: false,
      });
      return data?.listing || null;
    },
  },

  reviews: {
    async list(revieweeId, limit = 50) {
      const data = await request(
        `/api/reviews${buildQuery({ reviewee_id: revieweeId, limit })}`,
        { auth: false },
      );
      return Array.isArray(data?.data) ? data.data : [];
    },
    upsert({ revieweeId, rating, comment }) {
      return request('/api/reviews', {
        method: 'POST',
        body: { reviewee_id: revieweeId, rating, comment },
      });
    },
  },

  uploads: {
    uploadListingImage(file) {
      const form = new FormData();
      form.append('file', file);
      return request('/api/uploads/listing-image', { method: 'POST', body: form });
    },
    uploadResourcePdf(file) {
      const form = new FormData();
      form.append('file', file);
      return request('/api/uploads/resource', { method: 'POST', body: form });
    },
    remove(bucket, path) {
      return request(
        `/api/uploads/${encodeURIComponent(bucket)}${buildQuery({ path })}`,
        { method: 'DELETE' },
      );
    },
  },

  admin: {
    profiles() {
      return request('/api/admin/profiles');
    },
    reviewVerification(userId, { approve, reason = null }) {
      return request(`/api/admin/profiles/${encodeURIComponent(userId)}/verification`, {
        method: 'POST',
        body: { approve, reason },
      });
    },
  },
};

export default api;
