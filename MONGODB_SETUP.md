# CampusBazaar on MongoDB — setup & deployment guide

CampusBazaar now runs on a fully self-owned **Node.js + Express + MongoDB** stack:

| Layer | Technology |
| --- | --- |
| Frontend | React 19 + Vite 8 + Tailwind CSS 3 + `vite-plugin-pwa` (unchanged, hosted on Vercel/Netlify) |
| API | Express 5 in [`server/`](server) — all business logic lives here (no direct browser → database access) |
| Database | MongoDB Atlas (collections `profiles`, `listings`, `requests`, `resources`, `reviews`) |
| Auth | Email + password with `bcryptjs`, stateless **JWT** bearer tokens (`jsonwebtoken`) |
| Storage | **Cloudinary** for listing images, Study Vault PDFs and private Student ID cards (local-disk fallback for development) |
| Email | Password-reset emails through **Resend** (falls back to console logging in development) |

The original Supabase implementation remains untouched on the `main` branch; this branch (`mongo-migration`) removes Supabase from the frontend and backend completely.

> **No secret ever ships to the browser.** The frontend only knows `VITE_API_URL`. The MongoDB connection string, JWT secret, Cloudinary API secret and Resend key live only in the backend environment.

---

## Table of contents

1. [What you need](#1-what-you-need)
2. [Create the MongoDB Atlas cluster](#2-create-the-mongodb-atlas-cluster)
3. [Create a Cloudinary account](#3-create-a-cloudinary-account)
4. [Configure password-reset email (optional but recommended)](#4-configure-password-reset-email-optional-but-recommended)
5. [Run the backend locally](#5-run-the-backend-locally)
6. [Run the frontend locally](#6-run-the-frontend-locally)
7. [Deploy the backend to Render or Railway](#7-deploy-the-backend-to-render-or-railway)
8. [Point Vercel / Netlify at the deployed API](#8-point-vercel--netlify-at-the-deployed-api)
9. [Promote your first admin](#9-promote-your-first-admin)
10. [Environment variables](#10-environment-variables)
11. [API reference](#11-api-reference)
12. [Security model](#12-security-model)
13. [Tests](#13-tests)
14. [What changed from the Supabase version](#14-what-changed-from-the-supabase-version)
15. [Troubleshooting](#15-troubleshooting)

---

## 1. What you need

- **Node.js 20.19+** (or 22 LTS) and npm.
- A free **[MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register)** account.
- A free **[Cloudinary](https://cloudinary.com/users/register_free)** account (production storage; local disk works for development).
- Optional: a **[Resend](https://resend.com)** account for password-reset emails.
- Optional: a **[Render](https://render.com)** or **[Railway](https://railway.app)** account for hosting the API (both have free/cheap plans).

---

## 2. Create the MongoDB Atlas cluster

1. Sign in at [cloud.mongodb.com](https://cloud.mongodb.com) → **Create** a cluster.
2. Choose the free **M0** tier and a region close to your users (e.g. **Mumbai / `ap-south-1`** or **Singapore**).
3. **Database Access** (left sidebar) → **Add New Database User**:
   - Authentication: **Password**
   - Username: `campusbazaar`
   - Password: click **Autogenerate Secure Password** and copy it somewhere safe.
   - Role: **Atlas admin** (or `readWrite` on the `campusbazaar` database).
4. **Network Access** → **Add IP Address**:
   - For local development, add your current IP.
   - For Render/Railway (whose outbound IPs change), add `0.0.0.0/0` (allow from anywhere). Access is still protected by the database user password.
5. **Database** → **Connect** → **Drivers** → choose **Node.js** and copy the connection string. It looks like:

   ```text
   mongodb+srv://campusbazaar:<db_password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
   ```

   Replace `<db_password>` with the real password and insert the database name after the host:

   ```text
   mongodb+srv://campusbazaar:<db_password>@cluster0.abcde.mongodb.net/campusbazaar?retryWrites=true&w=majority&appName=Cluster0
   ```

   That full string is your `MONGODB_URI`. (If you leave the database name out, `MONGODB_DB` — default `campusbazaar` — is used instead.)

> You do **not** need to create collections or indexes by hand. The API creates its indexes on startup (unique email, status/category/university lookups, etc.).

---

## 3. Create a Cloudinary account

1. Sign in at [cloudinary.com](https://cloudinary.com) and open the **Dashboard**.
2. Copy these three values from **Product Environment Credentials**:
   - **Cloud name** → `CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`
3. That's it — the API creates its own folders under `<CLOUDINARY_FOLDER>/<bucket>/<user-id>/`:
   - `listing-images` — public images (JPG/PNG/WebP, max 5 MB)
   - `study-resources` — public PDFs (max 10 MB)
   - `id-cards` — **private** Student ID images, delivered only through short-lived signed URLs

> If the three Cloudinary variables are left blank, uploads are stored on the server's local disk under `server/.uploads/` instead. That is great for development and automated tests, but **not for production**: Render/Railway disks are ephemeral unless you pay for a persistent volume.

> **Resend sandbox note:** with `onboarding@resend.dev` as the sender, Resend only delivers to the email address that owns the Resend account. Verify your own domain in Resend (Domains → Add Domain → DNS records) and set `EMAIL_FROM=CampusBazaar <noreply@yourdomain.com>` before going live.

---

## 4. Configure password-reset email (optional but recommended)

1. Create a [Resend](https://resend.com) account and an **API key** → `RESEND_API_KEY`.
2. Set `EMAIL_FROM` to a sender on a verified domain, e.g. `CampusBazaar <noreply@yourdomain.com>`.
3. Set `APP_URL` to your frontend origin (e.g. `https://campusbazaar01.vercel.app`) so reset links open the right site.

Without `RESEND_API_KEY`, the API logs the reset link to its console and — when `EXPOSE_RESET_LINK=true` (the default outside production) — also returns it to the browser so you can finish the flow on the **Forgot password?** card without an inbox. **Never set `EXPOSE_RESET_LINK=true` in production.**

---

## 5. Run the backend locally

```bash
cd campusbazaar/server
npm install
```

Create `server/.env` from the example:

**PowerShell (Windows)**

```powershell
Copy-Item .env.example .env
notepad .env
```

**macOS / Linux / Git Bash**

```bash
cp .env.example .env
```

Minimum local values:

```dotenv
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://campusbazaar:<password>@cluster0.xxxxx.mongodb.net/campusbazaar?retryWrites=true&w=majority
MONGODB_DB=campusbazaar
JWT_SECRET=<paste-the-output-of-the-generator-command-below>
CLIENT_ORIGINS=http://localhost:5173,http://localhost:5174
APP_URL=http://localhost:5173
PUBLIC_BASE_URL=http://localhost:5000
```

Generate a strong JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Seed the demo data (9 verified students, 10 listings, 6 requests, 8 free resources, 10 reviews):

```bash
npm run seed
```

Start the API in watch mode:

```bash
npm run dev
```

Check it is alive:

- <http://localhost:5000/api/health> → `{"ok":true,"service":"campusbazaar-api","storage":"local"|"cloudinary",...}`
- Demo sign-in also works through the API:

  ```bash
  curl -X POST http://localhost:5000/api/auth/login \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"ayesha.siddiqui@neduet.edu.pk\",\"password\":\"Campus123!\"}"
  ```

> `npm run seed` is idempotent: it replaces the demo records by fixed UUIDs without touching other accounts. Demo password: **`Campus123!`**.

---

## 6. Run the frontend locally

From the **project root** (one level above `server/`):

```bash
npm install
```

Create `.env.local` from `.env.example` and set the API URL:

```dotenv
VITE_API_URL=http://localhost:5000
```

Start Vite:

```bash
npm run dev
```

Open <http://localhost:5173>. If `VITE_API_URL` is missing you'll see a friendly **“One step before launch”** checklist instead of a blank page.

With both dev servers running you can sign in with any [demo account](../README.md#demo-accounts), browse the Marketplace, Tutors, Study Vault and Wanted Board, post listings/resources/requests, upload a Student ID and review it from `/admin`.

---

## 7. Deploy the backend to Render or Railway

The backend is a standard Node web service. Use **`server/` as the root directory** (or set the same settings in a monorepo).

### Render

1. Push the `mongo-migration` branch (or your merged `main`) to GitHub.
2. [dashboard.render.com](https://dashboard.render.com) → **New +** → **Web Service** → connect the repository.
3. Settings:
   - **Root Directory:** `server`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. **Environment** → add all variables from the [table below](#10-environment-variables), with production values:
   - `NODE_ENV=production`
   - `MONGODB_URI`, `MONGODB_DB`
   - `JWT_SECRET` (32+ random characters)
   - `CLIENT_ORIGINS=https://campusbazaar01.vercel.app` (plus any custom domain / Netlify URL)
   - `APP_URL=https://campusbazaar01.vercel.app`
   - `PUBLIC_BASE_URL=https://<your-service>.onrender.com`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`
   - `RESEND_API_KEY`, `EMAIL_FROM` (optional but recommended)
   - Do **not** set `EXPOSE_RESET_LINK`.
5. **Create Web Service** and wait for the deploy. Visit `https://<your-service>.onrender.com/api/health` — it should report `"ok": true, "storage": "cloudinary"`.
6. Seed demo data once (from Render's **Shell** tab):

   ```bash
   npm run seed
   ```

### Railway

1. [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo** → pick the repository.
2. Service **Settings**:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Healthcheck Path:** `/api/health`
3. **Variables** → add the same production variables as above (`PORT` is injected by Railway automatically; `PUBLIC_BASE_URL` should be your Railway public domain).
4. **Settings → Networking → Generate Domain** to get the public HTTPS URL.
5. Seed once from a local machine pointing at the production database, or from Railway's shell:

   ```bash
   npm run seed
   ```

   (Only run this against the production database if you want demo data there. Remove or change the demo accounts before a real launch.)

### Keep the API awake (Render free tier)

Render's free web services sleep after 15 minutes of inactivity and cold-start on the next request (usually 30–60 seconds). To avoid that, either upgrade to a paid instance or ping `https://<your-service>.onrender.com/api/health` every 10–14 minutes with a free uptime monitor (e.g. [UptimeRobot](https://uptimerobot.com) or [cron-job.org](https://cron-job.org)).

---

## 8. Point Vercel / Netlify at the deployed API

In your Vercel (or Netlify) project settings → **Environment Variables**, set:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<your-service>.onrender.com` (no trailing slash) |

Redeploy the frontend so Vite bakes the new variable into the bundle. Then confirm in the backend environment:

- `CLIENT_ORIGINS` includes your exact frontend origin(s), e.g. `https://campusbazaar01.vercel.app`.
- `APP_URL` is the same origin so password-reset links point to the live site.

> CORS is locked to `CLIENT_ORIGINS` in production. Requests from any other origin are rejected by the browser, so update the list whenever you add a domain (e.g. a Vercel preview URL or a Netlify URL).

### Post-deploy checklist

- [ ] `GET https://<api>/api/health` returns `ok: true` and `storage: "cloudinary"` (not `"local"`).
- [ ] The frontend loads listings and demo sign-in works.
- [ ] Uploading a listing image returns a `res.cloudinary.com/.../listing-images/...` URL.
- [ ] Uploading a Study Vault PDF returns a Cloudinary PDF URL and increments Karma by +10.
- [ ] Submitting a Student ID from a personal-email account shows **Pending**, and the ID opens from `/admin` through a Cloudinary signed URL that expires.
- [ ] **Forgot password?** delivers an email (or at least returns success) and the reset link opens `APP_URL/auth?reset_token=...`.
- [ ] `EXPOSE_RESET_LINK` is **not** set in production.

---

## 9. Promote your first admin

No admin is seeded on purpose. Register an account in the app (a `.edu.pk` email is auto-verified), then from `server/` with `MONGODB_URI` configured:

```bash
npm run make-admin -- your.email@neduet.edu.pk
```

Or in **MongoDB Atlas → Database → Browse Collections → campusbazaar → profiles** find the document with that email and set `is_admin` to `true`.

Sign out and back in — an **Admin** link appears in the desktop navbar and a shield icon in the mobile header. To demote someone:

```bash
npm run make-admin -- someone@example.com false
```

Admin flags can only be changed through the database / server script; no API endpoint lets a user promote themselves.

---

## 10. Environment variables

### Frontend (Vercel / Netlify / `.env.local`)

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:5000` or `https://campusbazaar-api.onrender.com` | Base URL of the Express API. Must include `http://` or `https://`. |

### Backend (`server/.env` or hosting dashboard)

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | `production` on Render/Railway. |
| `PORT` | No | `5000` | Render/Railway inject this automatically. |
| `MONGODB_URI` | Yes | — | MongoDB Atlas connection string (include the database name or set `MONGODB_DB`). |
| `MONGODB_DB` | No | `campusbazaar` | Database name when the URI does not include one. |
| `JWT_SECRET` | Yes | — | Long random string (32+ chars mandatory in production). Bumping it signs everyone out. |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime. |
| `CLIENT_ORIGINS` | Yes (prod) | localhost + `https://campusbazaar01.vercel.app` | Comma-separated list of exact frontend origins allowed by CORS. |
| `APP_URL` | Recommended | first `CLIENT_ORIGINS` entry | Frontend origin used in password-reset links. |
| `PUBLIC_BASE_URL` | Yes in prod (local storage) | `http://localhost:<PORT>` | Public URL of the API; used for local-disk upload URLs and HMAC-signed private previews. |
| `CLOUDINARY_CLOUD_NAME` | Prod | — | Cloudinary dashboard → Cloud name. Blank = local disk storage. |
| `CLOUDINARY_API_KEY` | Prod | — | Cloudinary dashboard → API Key. |
| `CLOUDINARY_API_SECRET` | Prod | — | Cloudinary dashboard → API Secret. **Server only.** |
| `CLOUDINARY_FOLDER` | No | `campusbazaar` | Root folder for all uploads. |
| `UPLOAD_DIR` | No | `server/.uploads` | Local-disk fallback folder (development only). |
| `RESEND_API_KEY` | No | — | Resend API key for password-reset emails. |
| `EMAIL_FROM` | No | `CampusBazaar <onboarding@resend.dev>` | Verified Resend sender address. |
| `EXPOSE_RESET_LINK` | No | `true` outside production | When true, `POST /api/auth/forgot-password` includes `reset_url` in the response (development convenience). Leave unset in production. |

---

## 11. API reference

All endpoints return JSON. Authenticated endpoints expect `Authorization: Bearer <token>`; 401 clears the session on the frontend. Errors are `{ "error": "message" }` with an appropriate HTTP status (400 validation, 401 auth, 403 forbidden, 404 missing, 409 duplicate, 413 file too large, 429 rate limited, 502 storage unavailable).

### Auth — `/api/auth`

| Method & path | Auth | Body / response |
| --- | --- | --- |
| `POST /signup` | — | `{ email, password, full_name? }` → `201 { token, user, profile }`. `.edu.pk` emails are auto-verified. |
| `POST /login` | — | `{ email, password }` → `{ token, user, profile }` |
| `GET /me` | JWT | `{ user, profile }` (fresh profile from the database) |
| `POST /signout` | — | `{ ok: true }` (JWTs are stateless; the client discards the token) |
| `POST /forgot-password` | — | `{ email }` → `{ ok: true }` (+ `reset_url` when `EXPOSE_RESET_LINK`). Always answers the same way for unknown emails. |
| `POST /reset-password` | — | `{ token, password }` → `{ token, user, profile }`. Single-use; invalidates all previous JWTs. |

Signup and forgot-password are rate-limited per IP.

### Profiles — `/api/profiles`

| Method & path | Auth | Notes |
| --- | --- | --- |
| `GET /me` | JWT | Own full profile (includes email, WhatsApp, verification state, Karma, admin flag). |
| `PATCH /me` | JWT | Update `full_name`, `university`, `department`, `semester`, `whatsapp`, `onboarding_completed`. Any other field (e.g. `is_admin`, `is_verified`, `contributor_points`) is rejected with 400. |
| `POST /me/student-id` | JWT | `multipart/form-data` with field `file` (JPG/PNG/WebP, max 5 MB). Moves verification to `pending`, stores the private path, clears any rejection reason. Already verified / `.edu.pk` accounts get 400. Returns the updated profile (200). |
| `GET /:id` | — | Public profile: `id, full_name, university, department, semester, is_verified, rating_average, rating_count, contributor_points, created_at` (404 if missing). Never exposes email, WhatsApp, Student ID path or admin flags. |

### Listings — `/api/listings`

| Method & path | Auth | Notes |
| --- | --- | --- |
| `GET /` | — | Query: `status`, `university`, `user_id`, `rate_type`, `offers_free_demo=true`, `category`, `categories` (comma list), `search`/`q`, `sort=newest\|price_asc\|price_desc`, `limit` (max 100), `offset` → `{ data, total }`. Each listing embeds `owner { id, full_name, university, is_verified, rating_average, rating_count, contributor_points }`. |
| `GET /:id` | — | Listing with `owner` detail (adds `department`, `semester`, `whatsapp`, `created_at`). |
| `POST /` | JWT | Requires `onboarding_completed`. Server sets `user_id`, `status: "active"`, and timestamps. `image_path` must live under the caller's `listing-images` folder. Peer Tutoring listings require `subjects_taught`, `rate_type` and `mode`. |
| `PATCH /:id` | JWT (owner) | Update allowed fields / `status` (`active` ↔ `sold`). |
| `DELETE /:id` | JWT (owner) | Deletes the listing and its stored image (best effort). |

### Requests — `/api/requests`

| Method & path | Auth | Notes |
| --- | --- | --- |
| `GET /` | — | Query: `status`, `university`, `user_id`, `category`, `request_kind=paid\|free_note`, `search`, `limit`, `offset` → `{ data, total }`. |
| `GET /:id` | — | Request with owner detail. |
| `POST /` | JWT | Requires onboarding. `request_kind: "free_note"` forces `category: "Free Notes"` and `budget: 0`. |
| `PATCH /:id` | JWT (owner) | Update allowed fields / `status` (`open` ↔ `fulfilled`). |
| `DELETE /:id` | JWT (owner) | Deletes the request and its stored image. |

### Study Vault resources — `/api/resources`

| Method & path | Auth | Notes |
| --- | --- | --- |
| `GET /` | — | Query: `uploaded_by`, `university`, `department`, `semester`, `course_name`, `resource_type`, `sort=newest\|popular`, `limit`, `offset` → `{ data, total }`. Embeds `uploader` (public fields + Karma). |
| `POST /` | JWT | Requires onboarding. Either an `https://` external link (`is_external_link: true`) or a PDF uploaded via `/api/uploads/resource` (`file_path` must be under the caller's `study-resources` folder). Awards **+10 Contributor Karma**. |
| `POST /:id/download` | — | Atomically increments `downloads_count` → `{ downloads_count }`. |
| `GET /:id/tutor` | — | Free-to-Paid bridge → `{ listing }` (or `null`): the uploader's newest active Peer Tutoring listing. |
| `DELETE /:id` | JWT (uploader) | Removes the resource and stored PDF, and subtracts 10 Karma (never below 0). |

### Reviews — `/api/reviews`

| Method & path | Auth | Notes |
| --- | --- | --- |
| `GET /` | — | Query: `reviewee_id` (required), `limit` → `{ data }`. Each review embeds `reviewer { id, full_name, university, is_verified }`. |
| `POST /` | JWT | `{ reviewee_id, rating (1–5), comment }`. One review per reviewer/reviewee pair (submitting again updates it). Self-reviews are rejected. Recomputes the reviewee's `rating_average` (2 decimals) and `rating_count` → `{ review, reviewee_stats }`. |

### Uploads — `/api/uploads`

| Method & path | Auth | Notes |
| --- | --- | --- |
| `POST /listing-image` | JWT | `multipart/form-data`, field `file` — JPG/PNG/WebP ≤ 5 MB → `{ path, url }`. |
| `POST /resource` | JWT | `multipart/form-data`, field `file` — PDF ≤ 10 MB → `{ path, url }`. |
| `DELETE /:bucket?path=...` | JWT (owner) | Clean up an orphaned upload; `bucket` is `listing-images` or `study-resources` and `path` must be inside the caller's folder. Private `id-cards` cannot be deleted through this route. |
| `GET /private?path=...&expires=...&sig=...` | signed URL | Local-disk only: serves a private Student ID when the HMAC signature and expiry are valid. |
| `GET /status` | — | `{ storage: "cloudinary"\|"local", cloudinary: boolean }`. |

### Admin — `/api/admin` (JWT + `is_admin`)

| Method & path | Auth | Notes |
| --- | --- | --- |
| `GET /profiles` | Admin | `{ profiles, signedUrls }` — up to 500 profiles, newest first. `signedUrls[path]` is a 2-hour signed URL for each `id_card_path`. |
| `POST /profiles/:id/verification` | Admin | `{ approve: true }` or `{ approve: false, reason }` (reason required when rejecting) → `{ profile }`. Approve requires a submitted Student ID. |

### Health

`GET /api/health` → `{ ok: true, service: "campusbazaar-api", storage, cloudinary, time }`.

---

## 12. Security model

- **All authorization is enforced in the Express API.** The browser never talks to MongoDB directly; every route re-checks the JWT, ownership and onboarding state, and admin routes require `req.profile.is_admin` loaded fresh from the database (a stale token can never keep admin access after a demotion).
- **Passwords** are hashed with `bcryptjs` (10 rounds) and never returned by any endpoint. `password_hash`, reset-token fields and `session_version` are stripped from every serialized profile.
- **JWT lifecycle.** Tokens are signed with `JWT_SECRET` and expire (`JWT_EXPIRES_IN`, default 7 days). `POST /api/auth/reset-password` increments the profile's `session_version`, immediately invalidating every token issued before the password change. Changing `JWT_SECRET` invalidates all sessions.
- **Password reset** tokens are 32 random bytes, stored only as a SHA-256 hash with a 1-hour expiry, single-use, and `forgot-password` responds identically whether or not the email exists.
- **Privilege fields are server-owned.** `PATCH /api/profiles/me` rejects any field outside the allow-list, so `is_admin`, `is_verified`, verification fields, `id_card_path`, `rating_average`, `rating_count` and `contributor_points` cannot be set by a client — not even by an admin through the profile endpoint.
- **Karma and ratings are computed by the server.** Resources award +10 on create and subtract 10 (floor 0) on delete; reviews upsert on `(reviewer_id, reviewee_id)` and recompute the aggregate rating from the stored reviews — no client can supply `contributor_points`, `rating_average` or `rating_count`.
- **Uploads** are validated by MIME type, extension and size, and stored under the caller's own folder (`<folder>/<bucket>/<user-id>/`). Create routes verify that `image_path` / `file_path` belongs to the caller's folder, so a user cannot attach or delete another user's file. Only orphans belonging to the caller can be removed via `DELETE /api/uploads/:bucket`.
- **Private Student IDs** live in Cloudinary's `id-cards` folder with delivery type `private`; the API hands admins a signed URL that expires after 2 hours. In local-disk mode the ID is never exposed through the public `/uploads/*` static mounts — only through an HMAC-signed, expiring `/api/uploads/private` URL generated for admins.
- **Public responses are minimal.** Listing/request cards and public profiles expose only safe fields; WhatsApp numbers appear only on the detail endpoints for signed-in students; emails are never included in public payloads.
- **CORS** is restricted to `CLIENT_ORIGINS` in production; development also allows any `http://localhost:<port>` / `http://127.0.0.1:<port>` origin.
- **Rate limiting** applies to `/api/auth/signup`, `/api/auth/login`, `/api/auth/forgot-password` and `/api/auth/reset-password` (300 requests / 15 min / IP). The app also sets `trust proxy` so Render/Railway's forwarded client IP is used.
- **Safe rendering.** React escapes user content; external links open with `rel="noopener noreferrer"`; external Drive/YouTube links are validated as `http(s)` URLs and never fetched or proxied by the server.

---

## 13. Tests

The backend has an integration test suite that boots the real Express app against an in-memory MongoDB (`mongodb-memory-server`) and uses the local-disk storage fallback:

```bash
cd server
npm test
```

The suite (18 tests) covers:

- signup (`.edu.pk` auto-verification, personal email, duplicate emails, validation), login, `/me`, and the forgot/reset-password flow (single-use token, old tokens revoked, old password rejected);
- profile updates (allowed fields, rejected privilege escalation), public-profile field hiding;
- Student ID upload (type/size checks, private storage, signed URL access + tampered signature rejection), admin-only queue, approve and reject flows;
- listing creation rules (onboarding, ownership of uploaded image paths, tutoring fields), search/filter/sort queries, owner-only status updates and deletes with image cleanup;
- request creation (paid vs free-note rules), filtering and owner-only updates/deletes;
- resource uploads: +10 Karma, download counter, Free-to-Paid tutor bridge, delete cleanup and −10 Karma; external links;
- review upsert, self-review rejection, aggregate rating recomputation;
- seeded data shapes, JSON 404/400 handling and `/api/health`.

> The first test run downloads a small MongoDB binary into the `mongodb-memory-server` cache (it is not stored in the repo).

---

## 14. What changed from the Supabase version

| Concern | Supabase (old `main`) | MongoDB (this branch) |
| --- | --- | --- |
| Database | Postgres with triggers, RPCs and RLS | MongoDB Atlas collections managed by the Express API |
| Auth | Supabase Auth (PKCE, email confirmation) | `bcryptjs` + JWT bearer tokens in `localStorage` |
| Storage | Supabase Storage buckets + policies | Cloudinary (signed URLs for private IDs) or local disk in dev |
| Business rules | SQL triggers / `SECURITY DEFINER` RPCs | Express route handlers (`server/src/routes/*`) |
| Email | Supabase Auth email | Resend (console fallback in development) |
| Frontend env | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | `VITE_API_URL` only |
| IDs | Postgres `uuid` | UUID strings (`crypto.randomUUID()`) so existing route validation still works |
| Data shapes | PostgREST rows with embedded `owner`/`uploader`/`reviewer` | Same snake_case JSON from the API — frontend pages required minimal shape changes |

Removed from the repo on this branch: `src/lib/supabase.js`, the `@supabase/supabase-js` dependency, and the whole `supabase/` folder. The Supabase version remains available on `main` until you are ready to merge.

---

## 15. Troubleshooting

| Symptom | Fix |
| --- | --- |
| Setup screen says “One step before launch” | `.env.local` is missing or `VITE_API_URL` is not an `http(s)` URL. Set it and restart `npm run dev` (or redeploy the frontend). |
| Frontend shows “Failed to fetch” | Backend not running or wrong `VITE_API_URL`. Check `GET <VITE_API_URL>/api/health` in a browser. |
| Browser console shows a CORS error | Add the exact frontend origin (scheme + host + port, no trailing slash) to `CLIENT_ORIGINS` and restart the API. |
| API exits with `JWT_SECRET is missing or too short` | Set a 32+ character `JWT_SECRET` in `server/.env`. |
| API exits with `MONGODB_URI is not set` | Paste the Atlas connection string into `server/.env` (include the database name or set `MONGODB_DB`). |
| `MongoServerSelectionError` / connection timeout | In Atlas → **Network Access**, allow your IP (or `0.0.0.0/0` for hosting providers); double-check the DB username/password in `MONGODB_URI` (URL-encode special characters). |
| `npm run seed` → `No profile found` / login fails for demo users | Run `npm run seed` from `server/` with the right `MONGODB_URI`; the password is exactly `Campus123!`. |
| `server` console: `No RESEND_API_KEY configured` | Expected in development. Copy the reset link from the console (or use the link shown on the Forgot-password card). Add a Resend key for real email delivery. |
| Resend returns a 403/422 or mail never arrives | With `onboarding@resend.dev`, Resend only delivers to the account owner's inbox. Verify your domain and use a sender on it. |
| Uploads work locally but disappear after a Render/Railway restart | Local disk is ephemeral on those hosts. Configure Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) and check `/api/health` reports `"storage": "cloudinary"`. |
| `/admin` says “Admins only” | Run `npm run make-admin -- your@email` from `server/` (or set `is_admin: true` in Atlas), then sign out and back in. |
| Admin panel cannot preview a Student ID | Click **Refresh queue**. Cloudinary URLs are signed for 2 hours; local signed URLs need `PUBLIC_BASE_URL` to match the URL you actually open the API on. |
| “File is too large” (413) | Listing images max 5 MB (JPG/PNG/WebP); Study Vault PDFs max 10 MB; Student IDs max 5 MB (JPG/PNG/WebP). |
| PDF upload rejected | Must be `application/pdf` under 10 MB. For external resources use a full `https://` Google Drive / YouTube link set to “Anyone with the link”. |
| Render free service is slow on first request | The free instance sleeps when idle; the first request takes ~30–60 s to wake it. Use an uptime monitor on `/api/health` or a paid instance. |
| `npm test` stalls on first run | `mongodb-memory-server` is downloading its MongoDB binary. Wait for it to finish (it is cached for later runs). |
| Service worker doesn't update / Install app doesn't appear | Service workers need HTTPS or localhost and a production build. Run `npm run build && npm run preview`, then hard-refresh once after a deploy. |
| Old Supabase data is still cached in a browser | Clear the site's `localStorage` (the app now stores only `campusbazaar.auth.token`), or sign in again after deploying the new frontend. |

---

Built for Karachi's campuses — **CampusBazaar**.
