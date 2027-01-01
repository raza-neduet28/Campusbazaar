# Campusbazaar
# CampusBazaar

**Karachi's student marketplace, peer-tutoring network & 100% free Study Vault — a production-ready, mobile-first PWA.**

CampusBazaar helps students at **NED, KU, SSUET, FAST, IBA and Bahria University** buy, sell and rent textbooks, calculators, lab kits and hostel essentials, book verified peer tutors & exam crash courses, share **100% free community study resources** in the Study Vault, and post paid or free-note Wanted Board requests — with trust built in through university-email verification, Student ID review and student reviews.

One unified account lets a student post a listing, share free notes as a PDF or Drive/YouTube link, post a Wanted Board request, tutor peers, and message via WhatsApp with a single tap. No buyers/sellers split, no chat inbox to babysit, no payment gateway to maintain.

### Four focused sections (+ Post & Profile)

| Section | Route | Purpose |
| --- | --- | --- |
| **Marketplace** | `/` | Paid physical items & campus services only — no tutors, no notes. |
| **Tutors** | `/tutors` | Peer Tutoring & Exam Crash Courses with a *Free 15-min Demo* badge and subject/university filters. |
| **Study Vault** | `/vault` | 100% free community notes, past papers, lecture slides, lab manuals & YouTube playlists — no paywall. |
| **Requests** | `/requests` | Wanted Board for both **Free Note Requests** and **Paid Item / Tutor Requests**. |
| **Post** | `/create` | One `+ Post` button with three modes: Sell / Offer Service, Share Free Resource, Post a Request. |
| **Profile** | `/profile` | Contributor Karma, Top Contributor badge, listings, requests and shared resources. |

**The Free-to-Paid bridge:** every resource in the Study Vault is free forever. When a student opens/downloads one, CampusBazaar checks whether that uploader is also an active **Peer Tutoring** tutor. If so, a highlighted, non-intrusive panel expands under the resource inviting the reader to book a 1-on-1 session or crash course (or ask on WhatsApp) — turning free generosity into paid tutoring demand.

---

## Table of contents

1. [What's inside](#whats-inside)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Prerequisites](#prerequisites)
5. [Supabase setup (5 minutes)](#supabase-setup-5-minutes)
   - [Upgrading an existing project (Study Vault migration)](#upgrading-an-existing-project-study-vault-migration)
6. [Run locally](#run-locally)
7. [Demo accounts](#demo-accounts)
8. [How verification & admin approval work](#how-verification--admin-approval-work)
9. [PWA & offline behaviour](#pwa--offline-behaviour)
10. [Deploying to Vercel](#deploying-to-vercel)
11. [Deploying to Netlify](#deploying-to-netlify)
12. [Environment variables](#environment-variables)
13. [Security model](#security-model)
14. [Before a real launch](#before-a-real-launch)
15. [Troubleshooting](#troubleshooting)

---

## What's inside

| Area | What you get |
| --- | --- |
| **Authentication** | Email/password sign-up and sign-in via Supabase Auth, email-confirmation flow with resend, **Forgot password?** reset-link flow (choose a new password after clicking the emailed link), friendly error messages, redirect back to the page you were trying to open. |
| **Onboarding** | Two-step form: Full Name, University (`NED`, `KU`, `SSUET`, `FAST`, `IBA`, `Bahria`, `Other`), Department, Semester → Pakistani WhatsApp number (`+92…`). |
| **Verification** | `.edu.pk` emails are verified automatically at signup. Personal-email students upload a Student ID photo (JPG/PNG/WebP, max 5 MB) from their profile to the **private** `id-cards` bucket and wait for admin review. |
| **Marketplace (`/`)** | Paid physical items & campus services only (`.in('category', MARKETPLACE_CATEGORIES)` hides tutors and notes). Debounced search, University + Category + Sort filters, listing cards with photo or category artwork, `Rs.` price, university badge, `Verified Student` badge and the `Top Contributor` badge when earned. |
| **Tutors (`/tutors`)** | Active **Peer Tutoring** feed (1-on-1 sessions & exam crash courses), subject search, University and Session Type filters, a **Free 15-min Demo** toggle, and tutor cards showing badges and rates. CTAs deep-link to `/create?type=listing&category=Peer%20Tutoring` and `/create?type=request&kind=paid&category=Peer%20Tutoring`. |
| **Study Vault (`/vault`)** | 100% free community study resources in a separate `resources` table. Cascading academic folder filters — **University → Department → Semester → Course** — plus debounced search, **Resource Type** pills with live counts, sort (Newest / Most downloaded), Contributor Karma panel, and folder-entry resource cards showing title, course, university/semester, type badge, uploader with Verified / Top Contributor badges, download count and a direct **Open / Download** button that increments `downloads_count` through the `increment_resource_downloads` RPC. |
| **Free-to-Paid bridge** | Opening/downloading a resource checks for an active Peer Tutoring listing by the uploader. If found, a highlighted panel expands under the resource: “Uploaded by *Name* (*University*, Verified) — Need help understanding *Course*? **Book a 1-on-1 Session or Crash Course with *Name***” with **Book with *Name*** (tutor listing) and **Ask on WhatsApp** buttons. Results are cached per resource. |
| **Contributor Karma** | `profiles.contributor_points` (+10 per uploaded resource through a DB trigger; −10 on delete/reassign) and a `>= 30` **Top Contributor** badge shown automatically on profiles, listings, requests and resources. The Vault shows points and how many uploads remain to unlock the badge. |
| **Wanted Board (`/requests`)** | Open requests feed split by kind tabs — **All / Free Note Requests / Paid Item-Tutor Requests** — with search, University and Category filters. Free-note requests are always `budget = 0`, `category = 'Free Notes'` and show **I Have Notes (WhatsApp)**; paid requests use **I Can Help (WhatsApp)**. Unverified students are guided to verify instead of getting a dead contact button. |
| **Create Post (`/create`)** | Three-option segmented selector: **(1) Sell / Offer Service** (Marketplace + Peer Tutoring listings), **(2) Share Free Resource** (PDF upload up to 10 MB to the public `study-resources` bucket **or** Google Drive / YouTube Playlist link), **(3) Post a Request** with a **Paid Item / Tutor Request** vs **Free Note Request** toggle. Live previews, drag-and-drop uploads with validation and orphan cleanup, dynamic tutoring fields for Peer Tutoring, and URL params (`?type=listing|resource|request`, `?category=…`, `?kind=free_note`). |
| **Detail pages** | Full listing or request details, owner card (name, university, Verified + Top Contributor badges, average rating, review count) linking to the public profile, one-tap WhatsApp CTA with a pre-filled message, physical-item safety banner, free-note request styling, owner actions (mark sold / fulfilled, reopen, delete with confirmation), and a mobile sticky action bar. |
| **Reviews** | Any signed-in student can leave one 1–5 star review with a short comment for another student. Reviews are editable (same form updates the existing review) and average/count update automatically through a Postgres trigger. |
| **Profile** | Own profile: Contributor Karma stat, Top Contributor badge, edit details, verification card with Student ID upload, account details, **My posts** tabs (Listings / Requests / Resources) with status toggle, resource Open/Download, delete with storage + Karma cleanup, and the reviews you've received. Public profile (`/students/:id`): only safe fields, active listings, shared free resources and reviews — never email, WhatsApp, ID path or admin flags. |
| **Admin panel** (`/admin`) | Protected by `profiles.is_admin`. Stats, tabs (Pending / Verified / Rejected / All students), secure time-limited signed URLs to view private Student IDs from the `id-cards` bucket, **Approve** in one click and **Reject** with a required reason that the student sees on their profile. |
| **Mobile-first UI** | Mobile header + bottom navigation (Marketplace, Tutors, center `+ Post`, Study Vault, Requests; Profile in the mobile header), desktop top navigation (Marketplace, Tutors, Study Vault, Requests, Admin, Post, Profile), sticky headers, safe-area padding, loading skeletons, error states with retry, empty states with CTAs, accessible dialogs, and toast feedback for every action. |
| **PWA** | Installable app with custom icons (any + maskable), standalone display, app shortcuts, offline app-shell precache, and cache-first public listing photos. Private/auth data is never cached. |
| **Deployment** | `vercel.json` and `netlify.toml` with SPA fallback and correct service-worker / manifest headers. |

---

## Tech stack

- **React 19** + **Vite 8**
- **Tailwind CSS 3** with a custom deep-green / saffron / cream design system
- **React Router 7** (SPA routes)
- **Supabase** (Postgres, Auth, Storage, Row Level Security, RPCs)
- **FastAPI** (optional API layer in [`backend/`](backend/README.md) — Python 3.12, SQLAlchemy 2 + asyncpg, PyJWT; keeps Supabase Auth/Storage and all RLS/triggers/RPCs)
- **lucide-react** icons
- **vite-plugin-pwa** (Workbox service worker + web app manifest)
- **Plus Jakarta Sans Variable** bundled locally via `@fontsource-variable/plus-jakarta-sans` (no external font requests)

---

## Project structure

```text
campusbazaar/
├── index.html                  # Meta tags, theme colour, fonts loaded via src/main.jsx
├── package.json
├── vite.config.js              # React + VitePWA config (manifest, Workbox)
├── tailwind.config.js          # Brand palette, fonts, shadows, animations
├── postcss.config.js
├── vercel.json                 # Vercel SPA rewrites + cache headers
├── netlify.toml                # Netlify SPA redirect + cache headers
├── .env.example                # Copy to .env.local
├── README.md
├── public/
│   ├── favicon.svg
│   ├── apple-touch-icon.png
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   ├── maskable-icon-512x512.png
│   └── robots.txt
├── scripts/
│   └── generate_icons.py       # Pillow script used to generate the PWA icons
├── supabase/
│   ├── schema.sql              # Full idempotent schema: tables, triggers, RPCs, RLS, buckets & policies
│   ├── migrations/
│   │   └── 001_free_study_vault.sql  # Incremental upgrade for existing projects (Study Vault, Karma, request kinds)
│   └── seed.sql                # 9 demo students, 10 listings, 6 requests, 8 free resources, 10 reviews
├── backend/                    # Optional FastAPI API layer (see backend/README.md)
│   ├── app/                    # Config, DB/RLS transaction helper, JWT auth, models, schemas, routers
│   ├── tests/                  # Real-PostgreSQL integration tests (pgserver + supabase/schema.sql)
│   ├── requirements.txt / requirements-dev.txt
│   ├── .env.example / Dockerfile / Procfile
│   └── README.md               # Setup, endpoints, deployment, security model
└── src/
    ├── main.jsx                # Font/CSS imports, "Setup required" screen, <App />
    ├── App.jsx                 # Providers, routes, app shell, scroll restoration
    ├── index.css               # Tailwind layers, base styles, skeleton shimmer
    ├── context/
    │   ├── AuthContext.jsx     # Session + profile state, refresh / reload / sign out
    │   └── ToastContext.jsx    # success / error / info toasts (portal)
    ├── hooks/
    │   └── useDebouncedValue.js
    ├── lib/
    │   ├── constants.js        # Taxonomies (Marketplace / Paid / Request / Resources), limits, Karma thresholds
    │   ├── categoryMeta.js     # Icon + gradient art per category and resource type
    │   ├── helpers.js          # PKR, dates, WhatsApp builders, contributor helpers, semester labels, search, errors
    │   ├── styles.js           # Shared Tailwind class recipes
    │   ├── supabase.js         # Supabase client + isSupabaseConfigured flag
    │   └── api.js              # Optional FastAPI client (used only when VITE_API_URL is set)
    ├── components/
    │   ├── Avatar.jsx, Logo.jsx, VerifiedBadge.jsx, TopContributorBadge.jsx, UniversityBadge.jsx
    │   ├── StarRating.jsx, CategoryArt.jsx, FilterSelect.jsx
    │   ├── ListingCard.jsx, RequestCard.jsx, ResourceCard.jsx   # ResourceCard includes the Free-to-Paid bridge panel
    │   ├── Navbar.jsx (desktop) + MobileHeader, BottomNav.jsx
    │   ├── ProtectedRoute.jsx, ConfirmDialog.jsx, InstallButton.jsx
    │   ├── ReviewSection.jsx
    │   └── Loader.jsx, EmptyState.jsx, ErrorState.jsx, Skeletons.jsx
    └── pages/
        ├── Auth.jsx            # /auth
        ├── Onboarding.jsx      # /onboarding
        ├── Home.jsx            # / (Marketplace)
        ├── Tutors.jsx          # /tutors
        ├── Vault.jsx           # /vault (Study Vault)
        ├── Requests.jsx        # /requests
        ├── CreatePost.jsx      # /create (listing | resource | request)
        ├── ListingDetail.jsx   # /listings/:id and /requests/:id
        ├── Profile.jsx         # /profile and /students/:id
        ├── AdminPanel.jsx      # /admin
        └── NotFound.jsx        # *
```

**Routes**

| Route | Page | Access |
| --- | --- | --- |
| `/auth` | Sign in / Sign up / Forgot password / Choose a new password | Public (signed-in users are redirected) |
| `/onboarding` | Complete student profile | Signed in (skipped if already onboarded) |
| `/` | Marketplace (paid items + campus services) | Signed in + onboarded |
| `/tutors` | Tutors (Peer Tutoring & crash courses) | Signed in + onboarded |
| `/vault` | Study Vault (100% free resources) | Signed in + onboarded |
| `/requests` | Wanted Board (paid + free-note requests) | Signed in + onboarded |
| `/requests/:id` | Request detail | Signed in + onboarded |
| `/create` (`?type=listing\|resource\|request`, `?category=…`, `?kind=free_note`) | Create listing, share resource or post request | Signed in + onboarded |
| `/listings/:id` | Listing detail | Signed in + onboarded |
| `/profile` | Own profile, Karma, verification, listings/requests/resources | Signed in + onboarded |
| `/students/:id` | Public student profile | Signed in + onboarded |
| `/admin` | Verification desk | Signed in + onboarded + `is_admin` |
| `*` | Friendly 404 | Signed in + onboarded |

---

## Prerequisites

- **Node.js 20.19+** (or 22 LTS). The project was built and tested with Node 26 / npm 11.
- A free **[Supabase](https://supabase.com)** account.
- A modern browser (Chrome, Edge, Safari, Firefox) for the PWA.

---

## Supabase setup (5 minutes)

### 1. Create the project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
2. Pick a name (e.g. `campusbazaar`), a strong database password, and the region closest to Karachi (e.g. `ap-south-1` Mumbai or `ap-southeast-1` Singapore).
3. Wait until the project is ready.

### 2. Run the schema

1. Open **SQL Editor → New query**.
2. Paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. This creates everything in one go:
   - tables `profiles`, `listings`, `requests`, `resources`, `reviews` with constraints and indexes
   - helper/trigger functions (auto-profile on signup, `.edu.pk` auto-verification, sensitive-field protection including `contributor_points`, rating refresh, review field protection, +10/−10 Contributor Karma on resource insert/delete/reassign)
   - SECURITY DEFINER RPCs `submit_student_id`, `review_student_verification` and `increment_resource_downloads`
   - Row Level Security policies and grants (including public read + authenticated insert + owner/admin update/delete on `resources`)
   - storage buckets `listing-images` (public, 5 MB images), `study-resources` (public, PDF only, 10 MB) and `id-cards` (private) with their policies
   - `notify pgrst, 'reload schema'`

   It is idempotent — re-running it on the same project is safe.

   ### Upgrading an existing project (Study Vault migration)

   If your Supabase project was created from an earlier version of this repo, run the incremental migration **once** in **SQL Editor → New query**:

   [`supabase/migrations/001_free_study_vault.sql`](supabase/migrations/001_free_study_vault.sql)

   It is safe to re-run and it adds, without touching existing auth/users:

   - `profiles.contributor_points` (+ check constraint) and pins it in `protect_profile_sensitive_fields`
   - `requests.request_kind` (`paid` | `free_note`) plus `requests_kind_category_check` (free-note requests must be `category = 'Free Notes'` and `budget = 0`)
   - updated category constraints: `Campus Services` and `Free Notes` added (legacy `Digital Notes & Past Papers` stays valid but hidden in the UI)
   - the new `resources` table (title, description, university, department, semester 1–8, course name, resource type, file/link URL, external-link flag, download count, uploader, timestamps), indexes and updated-at trigger
   - `handle_resource_contributor_points` trigger (+10 on insert, −10 on delete/reassign) and an idempotent backfill of `count(*) * 10`
   - RLS policies and grants for `resources` + the `students can create their own basic profile` safeguard requiring `contributor_points = 0`
   - the public `study-resources` storage bucket (PDF only, 10 MB) and its folder-scoped policies
   - `notify pgrst, 'reload schema'`

   You do **not** need to run `schema.sql` again on an existing project if you run the migration. After migrating, re-run [`supabase/seed.sql`](supabase/seed.sql) only if you want the updated demo data (it is idempotent and upserts by fixed UUIDs).

### 3. Seed demo data

Open a **new query**, paste the entire contents of [`supabase/seed.sql`](supabase/seed.sql) and click **Run**.

It creates 9 demo students (all verified via `.edu.pk`), 10 active listings (Marketplace items, Campus Services and Peer Tutoring listings across NED / KU / FAST), 6 open Wanted Board requests (including two **Free Note** requests), **8 free Study Vault resources** shared by existing students, and 10 reviews. Contributor points are recomputed deterministically from resource counts, so **Bilal Ahmed** (3 resources) immediately has 30 points and the **Top Contributor** badge. Several seeded free resources are uploaded by active Peer Tutors (Hamza, Bilal, Daniyal) so the Free-to-Paid bridge works on first load.

> Wait a few seconds after seeding so the trigger-maintained rating averages are visible, then refresh.

### 4. Configure Auth URLs

In **Authentication → URL Configuration**:

| Setting | Value |
| --- | --- |
| **Site URL** | `http://localhost:5173` for local development (change to your production URL when you deploy) |
| **Redirect URLs** | `http://localhost:5173/**` and `https://<your-production-domain>/**` |

Also in **Authentication → Providers → Email**:
- **Email** provider is enabled by default.
- If **Confirm email** is enabled (default), new users must click the confirmation link before signing in. With the default **PKCE** flow the link returns to your `/auth` page and signs them in automatically.
- If you want instant signups while testing, turn **Confirm email** off. The `.edu.pk` auto-verification still happens.
- Seeded demo accounts already have confirmed emails, so they can sign in whether confirmation is on or off.

> The client uses `flowType: 'pkce'` and sends `emailRedirectTo: ${window.location.origin}/auth`.

### 5. Get your API keys

**Project Settings → API** (or **Project Settings → API Keys** in newer dashboards):

- **Project URL** → `VITE_SUPABASE_URL`
- **anon / public** key → `VITE_SUPABASE_ANON_KEY`

> Never put the **service_role** key in frontend environment variables or Vercel/Netlify. The app only needs the anon key; security is enforced by RLS and the RPCs.

### 6. Promote your first admin (optional, for `/admin`)

No admin account is seeded on purpose. Register an account in the app (any email works — `.edu.pk` is recommended so it is already verified), then run this in the SQL Editor:

```sql
update public.profiles
set is_admin = true
where email = 'your@email.edu.pk';
```

Sign out and back in (or refresh) as that user — an **Admin** link appears in the desktop navbar and as a shield icon in the mobile header, and `/admin` unlocks. To promote one of the demo students instead:

```sql
update public.profiles
set is_admin = true
where email = 'ayesha.siddiqui@neduet.edu.pk';
```

Admin rights can only be granted from the SQL Editor / service role — the profile guard trigger prevents any client-side escalation, even by admins.

---

## Run locally

```bash
cd campusbazaar
npm install
```

Create your local environment file.

**PowerShell (Windows)**

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

**macOS / Linux / Git Bash**

```bash
cp .env.example .env.local
```

`.env.local` should contain your real values:

```dotenv
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
# Optional — only when the FastAPI backend in backend/ is running:
# VITE_API_URL=http://localhost:8000
```

Start the dev server:

```bash
npm run dev
```

Open **http://localhost:5173**. If the keys are missing you'll see a friendly **“One step before launch”** setup checklist instead of a blank page.

### Production build

```bash
npm run build      # outputs dist/ including sw.js, workbox-*.js and manifest.webmanifest
npm run preview    # serves the production build at http://localhost:4173 — use this to test the PWA
```

### Other scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR (service worker disabled in dev) |
| `npm run build` | Production build + PWA service worker generation |
| `npm run preview` | Preview the production build locally |
| `npm run icons` | Regenerates PWA icons in `public/` using Python + Pillow (`pip install pillow`) |

### FastAPI backend (optional)

The live app keeps working with **Vercel + Supabase** exactly as before. A separate FastAPI service in [`backend/`](backend/README.md) can handle profiles, listings, requests, resources, reviews and admin actions on top of the same Supabase PostgreSQL database — Auth, Storage uploads/signed URLs, RLS policies, triggers and RPCs are unchanged.

- **Frontend:** `src/lib/api.js` checks `VITE_API_URL`. When it is empty (the default), every page uses its original Supabase client calls, so nothing breaks before the API is deployed. When set, pages call `VITE_API_URL/api/v1/...` with the student's Supabase access token.
- **Local:** follow [`backend/README.md`](backend/README.md) (`backend/.venv`, `backend/.env`, `uvicorn app.main:app --reload --port 8000`), then put `VITE_API_URL=http://localhost:8000` in `.env.local` and restart `npm run dev`.
- **Production:** deploy the `backend/` folder as a separate Python web service (Dockerfile/Procfile included), then add `VITE_API_URL=https://<your-api-host>` to Vercel and redeploy.
- **Tests:** `cd backend` → `.\\.venv\\Scripts\\python -m pytest -q` (15 integration tests against a real temporary PostgreSQL 16 with `supabase/schema.sql`, RLS, triggers and RPCs).

---

## Demo accounts

Every seeded account uses the password **`Campus123!`**.

| Email | Name | University | Department · Semester |
| --- | --- | --- | --- |
| `ayesha.siddiqui@neduet.edu.pk` | Ayesha Siddiqui | NED | Computer & Information Systems Engineering · 6th Semester |
| `hamza.tariq@neduet.edu.pk` | Hamza Tariq | NED | Mechanical Engineering · 4th Semester |
| `fatima.noor@uok.edu.pk` | Fatima Noor | KU | Chemistry · 4th Semester |
| `bilal.ahmed@uok.edu.pk` | Bilal Ahmed | KU | Computer Science · 5th Semester |
| `zainab.raza@ssuet.edu.pk` | Zainab Raza | SSUET | Software Engineering · 6th Semester |
| `usman.ali@ssuet.edu.pk` | Usman Ali | SSUET | Electrical Engineering · 3rd Semester |
| `maheen.khan@nu.edu.pk` | Maheen Khan | FAST | Computer Science · 4th Semester |
| `daniyal.sheikh@nu.edu.pk` | Daniyal Sheikh | FAST | Computer Science · 2nd Semester |
| `sara.iqbal@iba.edu.pk` | Sara Iqbal | IBA | Accounting & Finance · 5th Semester |

All demo accounts are verified via `.edu.pk` email, so they can post, see the Verified Student badge and use **I Can Help (WhatsApp)**. **Bilal Ahmed** (`bilal.ahmed@uok.edu.pk`) has 3 seeded resources → 30 Contributor Karma → the **Top Contributor** badge on his profile, listings, requests and resources.

> WhatsApp numbers on the demo accounts are placeholders (`+9230012345xx`). Use your own number when testing the WhatsApp CTA or replace a demo profile's number from **Profile → Edit profile** — `wa.me` will open with the message pre-filled for any valid Pakistani number.

### Trying things out

- **Marketplace & filters:** sign in as any demo user → `/` → search "calculator", filter by University or Category, sort **Price low → high**. Notice Peer Tutoring and notes do **not** appear here.
- **Tutors:** `/tutors` → search a subject (e.g. "Data Structures"), filter by University, toggle **Free 15-min Demo**, then open a tutor listing or click through to post a tutoring request.
- **Study Vault & Free-to-Paid bridge:** `/vault` → cascade **University → Department → Semester → Course**, click a **Resource Type** pill, and press **Open / Download** on a resource shared by Hamza, Bilal or Daniyal. The PDF/link opens in a new tab, the download count increments, and a highlighted **Need help understanding …? Book a 1-on-1 Session or Crash Course** panel expands underneath when that uploader has an active Peer Tutoring listing. Try a resource from Ayesha (no tutoring listing) to see that no bridge appears.
- **Listing detail & WhatsApp:** open a listing → check the owner card, Verified / Top Contributor badges and safety banner → **Chat on WhatsApp**. As the owner you'll instead see **Mark as sold** and **Delete**.
- **Wanted Board:** `/requests` → switch between **All / Free Note Requests / Paid Item-Tutor Requests**. Free note requests show *Free Note Request* instead of a budget and **I Have Notes (WhatsApp)**; paid requests show **I Can Help (WhatsApp)** for verified users.
- **Post:** `+ Post` → use the three-option selector:
  - **Sell / Offer Service** → choose **Peer Tutoring** to reveal Subjects, Rate Type, Mode and **Offers 15-min Free Demo**.
  - **Share Free Resource** → upload a PDF (≤ 10 MB) or paste a Drive / YouTube Playlist link, watch the live resource preview, then see **+10 Karma** and the new resource in `/vault`.
  - **Post a Request** → toggle **Paid Item / Tutor Request** vs **Free Note Request** (category locks to Free Notes and budget to Rs. 0).
- **Profile & Karma:** open **Profile** → see the Karma stat, Top Contributor badge (if ≥ 30), and **My posts** tabs for Listings / Requests / Resources. Delete one of your resources to see the Karma total drop by 10. Visit Bilal's public profile from a listing/request/resource to see his Top Contributor badge and shared resources.
- **Reviews:** open another student's profile from a listing/request owner card → leave a 1–5 star review → edit it and see the average update.
- **Forgot password:** on `/auth` → **Forgot password?** → enter your account email → **Send reset link** → open the link from your inbox *in the same browser* → you land on the **Choose a new password** card → save → you're signed in with the new password. The redirect back to `/auth` uses the deployed origin, so keep your production URL in Supabase **Authentication → URL Configuration → Redirect URLs**.
- **Verification:** sign up with a personal email (e.g. `you@gmail.com`) → skip/complete onboarding → **Profile → Student verification** → upload a Student ID image → it becomes **Pending**. As an admin, open `/admin` → view the signed image → **Approve** or **Reject** with a reason.
- **Admin:** promote your account using the SQL above and open `/admin`.

---

## How verification & admin approval work

1. **Signup trigger** — `handle_new_user` creates the `profiles` row. If the email matches `^[^@\s]+@[^@\s]+\.edu\.pk$`, the profile starts as `is_verified = true`, `verification_status = 'approved'`, `verification_method = 'edu_email'`, `verified_at = now()`.
2. **Personal email** — the profile starts unverified (`none` / `none`).
3. **Student ID upload** — on `/profile#verification` the student picks a JPG/PNG/WebP up to 5 MB. The browser uploads it to the private bucket at `<user-id>/<uuid>.<ext>`, then calls the `submit_student_id(p_storage_path)` RPC. The RPC verifies the caller owns the path and that the object exists in `id-cards`, then sets `verification_status = 'pending'`, `verification_method = 'student_id'`, stores `id_card_path` and clears any previous rejection reason.
4. **Admin review** — `/admin` lists students. The admin fetches time-limited signed URLs for all ID paths via `supabase.storage.from('id-cards').createSignedUrls(paths, 7200)`; thumbnails open the full ID in a new tab.
   - **Approve** calls `review_student_verification(p_user_id, true, null)` → sets verified, clears the rejection reason, stamps `verified_at`.
   - **Reject** requires a reason and calls `review_student_verification(p_user_id, false, reason)` → sets `rejected`, stores the reason.
5. **Student side** — the student sees **Pending**, **Approved**, or **Rejected** (with the admin's exact reason) on their verification card and can upload a replacement while not approved/verified. If a replacement is submitted, the old file is removed after the RPC succeeds.

Only **I Can Help (WhatsApp)** on Wanted Board requests and the **Verified Student** badge depend on `is_verified`. Unverified students can still browse, post listings/requests, and review others.

---

## PWA & offline behaviour

- `vite-plugin-pwa` runs in `generateSW` mode with `registerType: 'autoUpdate'`, so a new deployment activates on the next load.
- The manifest defines name, short name, theme (`#185e43`), background (`#f8f7f2`), standalone display, portrait orientation, three icons (`192`, `512`, maskable `512`) and four shortcuts (Marketplace, Study Vault, Tutors, Post).
- **Precached:** the app shell (HTML, JS, CSS, bundled fonts, icons, manifest/favicon).
- **Runtime cached (CacheFirst, 200 entries / 30 days):** only public photos under Supabase's `/storage/v1/object/public/listing-images/` path.
- **Never cached:** auth calls, Postgres REST calls, signed Student ID URLs, and anything from the private `id-cards` bucket. Offline you get the cached shell; live data and sign-in require a connection.
- In the installed app, signed-in sessions persist via Supabase's local storage; the service worker navigations fall back to `/index.html` so deep links work offline.

**Testing the PWA**

1. `npm run build && npm run preview` → open `http://localhost:4173`.
2. Chrome/Edge desktop: DevTools → **Application** → **Manifest** (no errors, icons load) and **Service Workers** (activated). Use the install icon in the address bar or the navbar's **Install app** button.
3. Android Chrome: **⋮ → Add to Home screen / Install app**.
4. iOS Safari: **Share → Add to Home Screen**.
5. The in-app **Install app** button uses the browser's `beforeinstallprompt` when available and shows platform-specific instructions on iOS or browsers that don't expose the prompt.

> The service worker is intentionally disabled during `npm run dev`; always validate PWA behaviour against `npm run preview` or a deployed URL.

---

## Deploying to Vercel

1. Push this `campusbazaar` folder to a GitHub/GitLab/Bitbucket repository (the repo root can be `campusbazaar` itself, or a monorepo with `campusbazaar` as a subfolder).
2. In [Vercel](https://vercel.com/new) → **Import** the repository.
3. Configure:
   - **Framework preset:** Vite (auto-detected)
   - **Root directory:** `campusbazaar` (if the repo contains other folders) — otherwise `./`
   - **Build command:** `npm run build` (from `vercel.json`)
   - **Output directory:** `dist`
4. **Environment Variables** (Production, Preview and Development):
   - `VITE_SUPABASE_URL` = your Project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon/public key
5. **Deploy.** `vercel.json` already handles SPA rewrites to `/index.html` and cache headers for `/sw.js`, `/manifest.webmanifest` and `/assets/*`.
6. Go back to Supabase → **Authentication → URL Configuration** and add `https://<your-vercel-domain>/**` to **Redirect URLs**, and set **Site URL** to your production domain.
7. Re-test sign-in, signup confirmation links, image upload and PWA install on the deployed URL.

---

## Deploying to Netlify

1. Push the project to a Git repository.
2. In [Netlify](https://app.netlify.com/start) → **Add new site → Import an existing project**.
3. Configure:
   - **Base directory:** `campusbazaar` (if the repo has other folders; leave empty if the repo root is this folder)
   - **Build command:** `npm run build`
   - **Publish directory:** `dist` (`netlify.toml` also sets these)
4. **Site configuration → Environment variables → Add a variable** (scope: All):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. **Deploy site.** `netlify.toml` defines the SPA fallback (`/* → /index.html`, 200) and long-lived cache headers for hashed assets.
6. Add `https://<your-netlify-domain>/**` to Supabase **Redirect URLs** and update **Site URL**.

> Both platforms need the SPA rewrite so deep links like `/listings/<id>` resolve to `index.html`. Both configs are already in place.

---

## Environment variables

| Variable | Required | Where to find it | Notes |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Supabase → Project Settings → API → Project URL | Example: `https://abcdefghijkl.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase → Project Settings → API → `anon` `public` key | Safe to ship in the browser; RLS protects data. Never use `service_role` here. |
| `VITE_API_URL` | No | URL of your deployed FastAPI backend (e.g. `https://campusbazaar-api.onrender.com`) | Leave empty to keep using Supabase directly. A trailing `/api/v1` is optional. Public URL only — never put secrets in `VITE_*` variables. |

Local development reads `.env.local` (git-ignored). Vercel/Netlify inject the same variables at build time. Changing them requires a restart of `npm run dev` or a redeploy. The backend's own secrets (`DATABASE_URL`, `SUPABASE_JWT_SECRET`, …) live only in the backend host's environment — see [`backend/.env.example`](backend/.env.example).

---

## Security model

- **RLS everywhere.** `profiles`, `listings`, `requests`, `resources` and `reviews` have RLS enabled. `profiles`, `listings`, `requests` and `reviews` are readable only by `authenticated` users; `anon` has no table privileges on them. `resources` is **publicly readable** (`anon` + `authenticated`) because the Study Vault is 100% free, while inserts require an authenticated uploader.
- **Owner-only writes.**
  - Listings/requests: insert only when `user_id = auth.uid()` **and** the owner's `onboarding_completed = true`; update/delete only by the owner or an admin. Requests must satisfy `request_kind = 'free_note' → category = 'Free Notes' and budget = 0`, while `request_kind = 'paid' → category <> 'Free Notes'`.
  - Resources: insert only when `uploaded_by = auth.uid()`; update/delete only by the uploader or an admin. Readers can never UPDATE `resources`, so the download counter is incremented exclusively through `increment_resource_downloads(uuid)`.
  - Reviews: insert only when `reviewer_id = auth.uid()` and `reviewer_id <> reviewee_id`; update/delete only by the reviewer or an admin. The `(reviewer_id, reviewee_id)` unique constraint enforces one review per student, and the app's upsert updates the existing one. A trigger freezes `reviewer_id`, `reviewee_id` and `created_at` for non-admins.
- **Contributor Karma is server-owned.** `handle_resource_contributor_points` is a SECURITY DEFINER trigger that awards +10 to the uploader on insert and removes 10 on delete or uploader reassignment. `protect_profile_sensitive_fields` pins `contributor_points` for every REST update (including admins), and the profile-insert fallback policy requires `contributor_points = 0`. The badge is purely derived in the UI from `contributor_points >= 30` — there is no badge flag to forge.
- **No client-side privilege escalation.** The `protect_profile_sensitive_fields` trigger pins `is_admin`, `email`, `is_verified`, verification fields, `id_card_path`, rating stats, `contributor_points` and `created_at` for regular REST updates. Even admins cannot promote admins or award points from the client — only `is_admin` and `contributor_points` remain pinned for them. Verification changes go through the SECURITY DEFINER RPCs, which run with owner privileges.
- **`increment_resource_downloads(p_resource_id uuid)`** is SECURITY DEFINER, revoked from `public` and granted to `anon`, `authenticated` and `service_role`. It only bumps `downloads_count` by 1 and returns the new count (or `0` if the resource does not exist).
- **`submit_student_id(text)`** requires authentication, rejects already-verified / `.edu.pk`-auto-verified profiles, requires the path's first segment to equal `auth.uid()` and checks that the object exists in `id-cards` before moving the profile to `pending`.
- **`review_student_verification(uuid, boolean, text)`** checks `public.is_admin(auth.uid())` (itself SECURITY DEFINER to avoid RLS recursion) and refuses to approve a profile with no Student ID unless it is already approved.
- **Admin check helper** `public.is_admin(uuid)` is SECURITY DEFINER with `set search_path = public`, revoked from `public` and granted only to `authenticated` and `service_role`.
- **Storage isolation.**
  - `listing-images` is public-read. Uploads/updates/deletes are restricted to the `<auth.uid()>/…` folder. Bucket limits: 5 MB, `image/jpeg`, `image/png`, `image/webp`.
  - `study-resources` is public-read. Uploads/updates/deletes are restricted to the `<auth.uid()>/…` folder. Bucket limits: 10 MB, `application/pdf` only. External Drive / YouTube links are stored as validated `http(s)` URLs in `resources.file_or_link_url` with `is_external_link = true` — the app never fetches or proxies them.
  - `id-cards` is **private** (`public = false`). Objects are selectable only by their owner or an admin, and writes are owner-folder only. Reads happen through short-lived signed URLs created in the admin panel. The bucket is also limited to 5 MB and the same MIME types.
- **No secrets in the client.** Only the anon key ships to the browser. Email addresses, WhatsApp numbers and Student ID paths are never included in public profile queries or listing cards; WhatsApp is only used to build a `wa.me` link for the post owner when a signed-in student taps contact.
- **Safe rendering.** React escapes all user content; no `dangerouslySetInnerHTML` is used. Links to Student IDs use `rel="noopener noreferrer"`.

---

## Before a real launch

- **Remove or change the demo accounts.** `supabase/seed.sql` publishes known emails and the password `Campus123!`. Before going live, delete them or change their passwords:
  ```sql
  -- Delete seeded demo content + accounts entirely (cascades to profiles, listings, requests, resources, reviews)
  delete from auth.users
  where id in (
    '11111111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111102',
    '11111111-1111-4111-8111-111111111103',
    '11111111-1111-4111-8111-111111111104',
    '11111111-1111-4111-8111-111111111105',
    '11111111-1111-4111-8111-111111111106',
    '11111111-1111-4111-8111-111111111107',
    '11111111-1111-4111-8111-111111111108',
    '11111111-1111-4111-8111-111111111109'
  );
  ```
  Or reset demo passwords in **Authentication → Users**.
- **Rotate credentials** if the anon key or database password was ever shared. Use a fresh Supabase project for production.
- **Confirm email settings.** Keep **Confirm email** on in production so only real inbox owners can sign in. Only `.edu.pk` domains trigger auto-verification — students at universities without a `.edu.pk` domain upload a Student ID and get admin-reviewed.
- **Staff the admin desk.** Promote at least two trusted admins (via SQL Editor) before launch; nobody can approve Student IDs otherwise.
- **Review the Student ID bucket.** Keep `id-cards` private, never copy IDs to public buckets or chats, and consider limiting retention of approved/rejected images according to your privacy policy.
- **Moderate the Study Vault.** Uploaded PDFs in `study-resources` are public forever by design. Add a takedown/report process for copyrighted textbooks or personal data, and make sure external Drive/YouTube links are shared publicly rather than exposing private folders.
- **Add rate limiting / abuse monitoring.** Supabase provides built-in auth rate limits; consider adding a CAPTCHA (Supabase Auth → Bot Protection) and reviewing unusual posting/review activity.
- **Check legal & privacy basics.** Publish terms and a privacy note explaining that you store university emails, WhatsApp numbers and Student ID photos for verification.
- **WhatsApp numbers** are user-entered and validated only by format (`^\+92[0-9]{10}$`). The app opens `wa.me` links; it does not send messages itself.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| “One step before launch” setup screen | `.env.local` is missing or still contains placeholder values. Copy `.env.example`, paste your Supabase URL and anon key, restart `npm run dev`. |
| Sign-in fails for demo users | Make sure `supabase/seed.sql` ran **after** `supabase/schema.sql` without errors, and the password is exactly `Campus123!`. Check **Authentication → Users** to see the accounts. |
| Signup succeeds but you see “Check your email” | **Confirm email** is enabled. Click the link in the email (it returns to `/auth`), or disable confirmation for testing in **Authentication → Providers → Email**. Add your deployed URL to **Redirect URLs** if the link redirects to localhost. |
| `/admin` says “Admins only” | Give your account `is_admin = true` with the SQL from step 6, then sign out and back in. |
| Student ID previews say “unavailable” | Signing is done by an admin. Ensure the viewer is admin, the bucket is named `id-cards`, and click **Refresh queue**. Approve/Reject still work without previews. |
| Student ID submit says “already verified” or “verified automatically” | `.edu.pk` accounts are auto-verified and never need an ID. Only personal-email accounts can submit. |
| Image upload fails | Use JPG, PNG or WebP under 5 MB. Confirm the schema's storage section ran successfully (buckets and policies exist in **Storage**). |
| Errors mention `request_kind`, `contributor_points`, `resources` or `increment_resource_downloads` | Your database is on the old schema. Run [`supabase/migrations/001_free_study_vault.sql`](supabase/migrations/001_free_study_vault.sql) once in the SQL Editor, then refresh (and re-run `seed.sql` for demo resources). |
| PDF upload to the Study Vault fails | Use a real PDF under 10 MB. Check **Storage** for the public `study-resources` bucket with `application/pdf` allowed; for links use a full `https://` Google Drive / YouTube URL with sharing set to “Anyone with the link”. |
| Deep links 404 on refresh after deploy | Use the provided `vercel.json` or `netlify.toml` SPA rewrite; both need the project root to be the folder containing those files. |
| Service worker doesn't update / install button doesn't appear | Service workers require HTTPS or localhost and a production build. Use `npm run build && npm run preview`; hard-refresh once after a new deploy. |
| `npm run build` errors after changing dependencies | Delete `node_modules` and `package-lock.json`, then re-run `npm install`. |
| FastAPI pages show “Could not reach the CampusBazaar server” | The API host is asleep/unreachable or `VITE_API_URL` is wrong. Check `https://<api-host>/health`, confirm the frontend origin is listed in the backend's `CORS_ORIGINS`, then redeploy. To roll back instantly, remove `VITE_API_URL` from Vercel and redeploy — the app falls back to Supabase. |
| API returns 401 for every request | `SUPABASE_JWT_SECRET` (HS256) or JWKS access (asymmetric signing keys) doesn't match the Supabase project that issued the browser session. See [`backend/README.md`](backend/README.md). |

---

Built for Karachi's campuses — **CampusBazaar**.
