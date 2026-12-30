# CampusBazaar

**Karachi's student marketplace, peer-tutoring network & 100% free Study Vault — a production-ready, mobile-first PWA.**

CampusBazaar helps students at **NED, KU, SSUET, FAST, IBA and Bahria University** buy, sell and rent textbooks, calculators, lab kits and hostel essentials, book verified peer tutors & exam crash courses, share **100% free community study resources** in the Study Vault, and post paid or free-note Wanted Board requests — with trust built in through university-email verification, Student ID review and student reviews.

One unified account lets a student post a listing, share free notes as a PDF or Drive/YouTube link, post a Wanted Board request, tutor peers, and message via WhatsApp with a single tap. No buyers/sellers split, no chat inbox to babysit, no payment gateway to maintain.

> **Stack:** React + Vite frontend on Vercel/Netlify, **Node.js + Express REST API** on Render/Railway, **MongoDB Atlas** database, **JWT** auth, **Cloudinary** storage and **Resend** password-reset email. Full infrastructure walkthrough: [`MONGODB_SETUP.md`](MONGODB_SETUP.md).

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
5. [Setup (MongoDB + Express + Cloudinary)](#setup-mongodb--express--cloudinary)
6. [Run locally](#run-locally)
7. [Demo accounts](#demo-accounts)
8. [How verification & admin approval work](#how-verification--admin-approval-work)
9. [PWA & offline behaviour](#pwa--offline-behaviour)
10. [Deploying the frontend (Vercel / Netlify) + API (Render / Railway)](#deploying-the-frontend-vercel--netlify--api-render--railway)
11. [Environment variables](#environment-variables)
12. [Security model](#security-model)
13. [Before a real launch](#before-a-real-launch)
14. [Troubleshooting](#troubleshooting)

---

## What's inside

| Area | What you get |
| --- | --- |
| **Authentication** | Email/password sign-up and sign-in through the CampusBazaar API (bcrypt + JWT bearer tokens), **Forgot password?** reset-link flow (choose a new password after clicking the emailed link), friendly error messages, redirect back to the page you were trying to open. |
| **Onboarding** | Two-step form: Full Name, University (`NED`, `KU`, `SSUET`, `FAST`, `IBA`, `Bahria`, `Other`), Department, Semester → Pakistani WhatsApp number (`+92…`). |
| **Verification** | `.edu.pk` emails are verified automatically at signup. Personal-email students upload a Student ID photo (JPG/PNG/WebP, max 5 MB) from their profile to **private** Cloudinary storage (`id-cards`) and wait for admin review. |
| **Marketplace (`/`)** | Paid physical items & campus services only (`categories` filter hides tutors and notes). Debounced search, University + Category + Sort filters, listing cards with photo or category artwork, `Rs.` price, university badge, `Verified Student` badge and the `Top Contributor` badge when earned. |
| **Tutors (`/tutors`)** | Active **Peer Tutoring** feed (1-on-1 sessions & exam crash courses), subject search, University and Session Type filters, a **Free 15-min Demo** toggle, and tutor cards showing badges and rates. CTAs deep-link to `/create?type=listing&category=Peer%20Tutoring` and `/create?type=request&kind=paid&category=Peer%20Tutoring`. |
| **Study Vault (`/vault`)** | 100% free community study resources in a dedicated `resources` collection. Cascading academic folder filters — **University → Department → Semester → Course** — plus debounced search, **Resource Type** pills with live counts, sort (Newest / Most downloaded), Contributor Karma panel, and folder-entry resource cards showing title, course, university/semester, type badge, uploader with Verified / Top Contributor badges, download count and a direct **Open / Download** button that atomically increments `downloads_count` through the API. |
| **Free-to-Paid bridge** | Opening/downloading a resource checks for an active Peer Tutoring listing by the uploader (`GET /api/resources/:id/tutor`). If found, a highlighted panel expands under the resource: “Uploaded by *Name* (*University*, Verified) — Need help understanding *Course*? **Book a 1-on-1 Session or Crash Course with *Name***” with **Book with *Name*** (tutor listing) and **Ask on WhatsApp** buttons. Results are cached per resource. |
| **Contributor Karma** | `profiles.contributor_points` (+10 per uploaded resource, −10 on delete) and a `>= 30` **Top Contributor** badge shown automatically on profiles, listings, requests and resources. The Vault shows points and how many uploads remain to unlock the badge. |
| **Wanted Board (`/requests`)** | Open requests feed split by kind tabs — **All / Free Note Requests / Paid Item-Tutor Requests** — with search, University and Category filters. Free-note requests always have `budget = 0`, `category = 'Free Notes'` and show **I Have Notes (WhatsApp)**; paid requests use **I Can Help (WhatsApp)**. Unverified students are guided to verify instead of getting a dead contact button. |
| **Create Post (`/create`)** | Three-option segmented selector: **(1) Sell / Offer Service** (Marketplace + Peer Tutoring listings), **(2) Share Free Resource** (PDF upload up to 10 MB to public storage **or** Google Drive / YouTube Playlist link), **(3) Post a Request** with a **Paid Item / Tutor Request** vs **Free Note Request** toggle. Live previews, drag-and-drop uploads with validation and orphan cleanup, dynamic tutoring fields for Peer Tutoring, and URL params (`?type=listing|resource|request`, `?category=…`, `?kind=free_note`). |
| **Detail pages** | Full listing or request details, owner card (name, university, Verified + Top Contributor badges, average rating, review count) linking to the public profile, one-tap WhatsApp CTA with a pre-filled message, physical-item safety banner, free-note request styling, owner actions (mark sold / fulfilled, reopen, delete with confirmation), and a mobile sticky action bar. |
| **Reviews** | Any signed-in student can leave one 1–5 star review with a short comment for another student. Reviews are editable (same form updates the existing review) and the reviewer's aggregate rating/count is recomputed by the API. |
| **Profile** | Own profile: Contributor Karma stat, Top Contributor badge, edit details, verification card with Student ID upload, account details, **My posts** tabs (Listings / Requests / Resources) with status toggle, resource Open/Download, delete with storage + Karma cleanup, and the reviews you've received. Public profile (`/students/:id`): only safe fields, active listings, shared free resources and reviews — never email, WhatsApp, ID path or admin flags. |
| **Admin panel** (`/admin`) | Protected by `profiles.is_admin`. Stats, tabs (Pending / Verified / Rejected / All students), secure time-limited signed URLs to view private Student IDs, **Approve** in one click and **Reject** with a required reason that the student sees on their profile. |
| **Mobile-first UI** | Mobile header + bottom navigation (Marketplace, Tutors, center `+ Post`, Study Vault, Requests; Profile in the mobile header), desktop top navigation (Marketplace, Tutors, Study Vault, Requests, Admin, Post, Profile), sticky headers, safe-area padding, loading skeletons, error states with retry, empty states with CTAs, accessible dialogs, and toast feedback for every action. |
| **PWA** | Installable app with custom icons (any + maskable), standalone display, app shortcuts, offline app-shell precache, and cache-first public listing photos. Private/auth data is never cached. |
| **Deployment** | Frontend: `vercel.json` and `netlify.toml` with SPA fallback and correct service-worker / manifest headers. Backend: `server/` is a standard Node web service for Render or Railway. |

---

## Tech stack

- **React 19** + **Vite 8**
- **Tailwind CSS 3** with a custom deep-green / saffron / cream design system
- **React Router 7** (SPA routes)
- **Node.js 20+ / Express 5** REST API in [`server/`](server)
- **MongoDB Atlas** via the official `mongodb` driver (collections: `profiles`, `listings`, `requests`, `resources`, `reviews`)
- **JWT** auth (`jsonwebtoken`) with `bcryptjs` password hashing
- **Cloudinary** storage for listing images, Study Vault PDFs and private Student ID cards (local-disk fallback in development)
- **Resend** for password-reset emails (console fallback in development)
- **lucide-react** icons
- **vite-plugin-pwa** (Workbox service worker + web app manifest)
- **Plus Jakarta Sans Variable** bundled locally via `@fontsource-variable/plus-jakarta-sans` (no external font requests)

---

## Project structure

```text
campusbazaar/
├── index.html                  # Meta tags, theme colour, fonts loaded via src/main.jsx
├── package.json                # Frontend dependencies & scripts
├── vite.config.js              # React + VitePWA config (manifest, Workbox)
├── tailwind.config.js          # Brand palette, fonts, shadows, animations
├── postcss.config.js
├── vercel.json                 # Vercel SPA rewrites + cache headers
├── netlify.toml                # Netlify SPA redirect + cache headers
├── .env.example                # Copy to .env.local (VITE_API_URL)
├── MONGODB_SETUP.md            # Step-by-step Atlas, Cloudinary, Resend, Render/Railway, Vercel guide
├── README.md
├── public/                     # favicon, PWA icons, robots.txt
├── scripts/
│   └── generate_icons.py       # Pillow script used to generate the PWA icons
├── server/                     # Node + Express + MongoDB API
│   ├── package.json            # API dependencies & scripts (dev / start / seed / make-admin / test)
│   ├── .env.example            # Backend environment variables
│   ├── src/
│   │   ├── index.js            # Boots the HTTP server after connecting to MongoDB
│   │   ├── app.js              # Express app: CORS, JSON, static uploads, routes, error handling
│   │   ├── config.js           # Environment configuration
│   │   ├── db.js               # MongoDB connection + indexes
│   │   ├── storage.js          # Cloudinary + local-disk storage, signed private URLs
│   │   ├── middleware/auth.js  # JWT sign/verify, requireAuth, requireAdmin, optionalAuth
│   │   ├── services/
│   │   │   ├── posts.js        # Validators & serializers for listings/requests/resources
│   │   │   └── email.js        # Resend password-reset emails + dev fallback
│   │   ├── routes/             # auth, profiles, listings, requests, resources, reviews, uploads, admin
│   │   ├── utils/              # http errors, validation, serializers
│   │   └── scripts/
│   │       ├── seed.js         # 9 demo students, 10 listings, 6 requests, 8 resources, 10 reviews
│   │       └── make-admin.js   # Promote/demote an account by email
│   └── test/                   # Node test-runner + supertest + mongodb-memory-server suite
└── src/
    ├── main.jsx                # Font/CSS imports, "Setup required" screen, <App />
    ├── App.jsx                 # Providers, routes, app shell, scroll restoration
    ├── index.css               # Tailwind layers, base styles, skeleton shimmer
    ├── context/
    │   ├── AuthContext.jsx     # JWT session + profile state, refresh / reload / sign out
    │   └── ToastContext.jsx    # success / error / info toasts (portal)
    ├── hooks/
    │   └── useDebouncedValue.js
    ├── lib/
    │   ├── api.js              # Fetch client for the CampusBazaar API + token storage
    │   ├── constants.js        # Taxonomies (Marketplace / Paid / Request / Resources), limits, Karma thresholds
    │   ├── categoryMeta.js     # Icon + gradient art per category and resource type
    │   ├── helpers.js          # PKR, dates, WhatsApp builders, contributor helpers, semester labels, errors
    │   └── styles.js           # Shared Tailwind class recipes
    ├── components/             # Avatar, cards, nav, dialogs, ReviewSection, skeletons, …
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
- A free **[MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register)** account (or a local MongoDB server).
- A free **[Cloudinary](https://cloudinary.com)** account for production file storage (optional for local development — uploads fall back to local disk).
- Optional: a free **[Resend](https://resend.com)** account for password-reset emails.
- A modern browser (Chrome, Edge, Safari, Firefox) for the PWA.

---

## Setup (MongoDB + Express + Cloudinary)

The detailed walkthrough lives in **[`MONGODB_SETUP.md`](MONGODB_SETUP.md)**. In short:

1. **MongoDB Atlas** — create a free M0 cluster, add a database user, allow your IP (and `0.0.0.0/0` for Render/Railway), and copy the connection string into `MONGODB_URI`.
2. **Cloudinary** — copy the cloud name, API key and API secret from the dashboard into `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.
3. **Resend (optional)** — copy an API key into `RESEND_API_KEY` and set `EMAIL_FROM` to a verified sender.
4. **Backend** — copy `server/.env.example` → `server/.env`, fill in the values (including a long random `JWT_SECRET`), run `npm install`, `npm run seed` and `npm run dev` inside `server/`.
5. **Frontend** — copy `.env.example` → `.env.local`, set `VITE_API_URL=http://localhost:5000`, run `npm install` and `npm run dev` in the project root.
6. **Admin** — register an account, then run `npm run make-admin -- your@email` inside `server/` (or set `is_admin: true` in Atlas).

> **No database schema or SQL to run.** MongoDB collections and indexes are created automatically by the API; `npm run seed` loads the demo data.

---

## Run locally

### 1. Backend API

```bash
cd server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
notepad .env                # fill in MONGODB_URI, JWT_SECRET, etc.
npm run seed                # demo data (password: Campus123!)
npm run dev                 # http://localhost:5000
```

- `GET http://localhost:5000/api/health` → `{"ok":true,...}`
- Without Cloudinary credentials, uploaded files are saved to `server/.uploads/` and served at `http://localhost:5000/uploads/...`. That is perfect for development and is what the automated tests use.

### 2. Frontend

From the project root:

```bash
npm install
cp .env.example .env.local  # Windows PowerShell: Copy-Item .env.example .env.local
```

`.env.local` should contain:

```dotenv
VITE_API_URL=http://localhost:5000
```

Start the dev server:

```bash
npm run dev
```

Open **http://localhost:5173**. If `VITE_API_URL` is missing or invalid you'll see a friendly **“One step before launch”** setup checklist instead of a blank page.

### Production build

```bash
npm run build      # outputs dist/ including sw.js, workbox-*.js and manifest.webmanifest
npm run preview    # serves the production build at http://localhost:4173 — use this to test the PWA
```

### Other scripts

| Command | Where | What it does |
| --- | --- | --- |
| `npm run dev` | root | Vite dev server with HMR (service worker disabled in dev) |
| `npm run build` | root | Production build + PWA service worker generation |
| `npm run preview` | root | Preview the production build locally |
| `npm run icons` | root | Regenerates PWA icons in `public/` using Python + Pillow (`pip install pillow`) |
| `npm run dev` | `server/` | Express API with `node --watch` |
| `npm start` | `server/` | Production API start command |
| `npm run seed` | `server/` | Seeds/replaces the demo accounts, listings, requests, resources and reviews |
| `npm run make-admin -- <email> [true\|false]` | `server/` | Promotes or demotes an account |
| `npm test` | `server/` | Runs the API integration test suite (in-memory MongoDB) |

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
- **Forgot password:** on `/auth` → **Forgot password?** → enter your account email → **Send reset link** → with Resend configured, open the link from your inbox; in development the API console prints the link and the card also shows it → you land on the **Choose a new password** card → save → you're signed in with the new password. The reset link uses `APP_URL`, so set it to your deployed origin in production.
- **Verification:** sign up with a personal email (e.g. `you@gmail.com`) → skip/complete onboarding → **Profile → Student verification** → upload a Student ID image → it becomes **Pending**. As an admin, open `/admin` → view the signed image → **Approve** or **Reject** with a reason.
- **Admin:** promote your account with `npm run make-admin -- your@email` (in `server/`) and open `/admin`.

---

## How verification & admin approval work

1. **Signup** — the API creates the `profiles` document. If the email matches `^[^@\s]+@[^@\s]+\.edu\.pk$`, the profile starts as `is_verified = true`, `verification_status = 'approved'`, `verification_method = 'edu_email'`, `verified_at = now`.
2. **Personal email** — the profile starts unverified (`none` / `none`).
3. **Student ID upload** — on `/profile#verification` the student picks a JPG/PNG/WebP up to 5 MB. The browser uploads it as `multipart/form-data` to `POST /api/profiles/me/student-id`; the API stores it privately under the caller's `id-cards` folder, sets `verification_status = 'pending'`, `verification_method = 'student_id'`, saves `id_card_path` and clears any previous rejection reason.
4. **Admin review** — `/admin` loads `GET /api/admin/profiles`, which returns every profile plus short-lived signed URLs for the Student ID paths; thumbnails open the full ID in a new tab.
   - **Approve** calls `POST /api/admin/profiles/:id/verification` with `{ approve: true }` → sets verified, clears the rejection reason, stamps `verified_at`.
   - **Reject** requires a reason and sends `{ approve: false, reason }` → sets `rejected`, stores the reason.
5. **Student side** — the student sees **Pending**, **Approved**, or **Rejected** (with the admin's exact reason) on their verification card and can upload a replacement while not approved/verified.

Only **I Can Help (WhatsApp)** on Wanted Board requests and the **Verified Student** badge depend on `is_verified`. Unverified students can still browse, post listings/requests, and review others.

---

## PWA & offline behaviour

- `vite-plugin-pwa` runs in `generateSW` mode with `registerType: 'autoUpdate'`, so a new deployment activates on the next load.
- The manifest defines name, short name, theme (`#185e43`), background (`#f8f7f2`), standalone display, portrait orientation, three icons (`192`, `512`, maskable `512`) and four shortcuts (Marketplace, Study Vault, Tutors, Post).
- **Precached:** the app shell (HTML, JS, CSS, bundled fonts, icons, manifest/favicon).
- **Runtime cached (CacheFirst, 200 entries / 30 days):** only public listing photos — Cloudinary images under a `listing-images/` folder, or the API's `/uploads/listing-images/` fallback.
- **Never cached:** API calls, signed Student ID URLs, private ID files and Study Vault PDFs. Offline you get the cached shell; live data and sign-in require a connection.
- In the installed app, the JWT is kept in `localStorage` (`campusbazaar.auth.token`) and restored on load through `GET /api/auth/me`; the service worker navigations fall back to `/index.html` so deep links work offline.

**Testing the PWA**

1. `npm run build && npm run preview` → open `http://localhost:4173`.
2. Chrome/Edge desktop: DevTools → **Application** → **Manifest** (no errors, icons load) and **Service Workers** (activated). Use the install icon in the address bar or the navbar's **Install app** button.
3. Android Chrome: **⋮ → Add to Home screen / Install app**.
4. iOS Safari: **Share → Add to Home Screen**.
5. The in-app **Install app** button uses the browser's `beforeinstallprompt` when available and shows platform-specific instructions on iOS or browsers that don't expose the prompt.

> The service worker is intentionally disabled during `npm run dev`; always validate PWA behaviour against `npm run preview` or a deployed URL.

---

## Deploying the frontend (Vercel / Netlify) + API (Render / Railway)

The backend must be deployed **first** so the frontend has a public API URL to call. Full step-by-step instructions are in [`MONGODB_SETUP.md`](MONGODB_SETUP.md#7-deploy-the-backend-to-render-or-railway).

### 1. Backend (Render or Railway)

- Root directory: `server`
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/api/health`
- Environment: `NODE_ENV=production`, `MONGODB_URI`, `MONGODB_DB`, `JWT_SECRET`, `CLIENT_ORIGINS`, `APP_URL`, `PUBLIC_BASE_URL`, `CLOUDINARY_*`, `RESEND_API_KEY`/`EMAIL_FROM`
- After the first deploy, run `npm run seed` once from the host's shell if you want demo data in production.
- Confirm `https://<api-domain>/api/health` returns `ok: true` and `storage: "cloudinary"`.

### 2. Frontend on Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. In [Vercel](https://vercel.com/new) → **Import** the repository.
3. Configure **Framework preset:** Vite, **Root directory:** the folder containing `package.json`, **Build command:** `npm run build`, **Output directory:** `dist`.
4. **Environment Variables** (Production, Preview and Development):
   - `VITE_API_URL` = `https://<your-api-domain>` (no trailing slash)
5. **Deploy.** `vercel.json` handles SPA rewrites to `/index.html` and cache headers for `/sw.js`, `/manifest.webmanifest` and `/assets/*`.
6. Add the Vercel domain (e.g. `https://campusbazaar01.vercel.app`) to `CLIENT_ORIGINS` and `APP_URL` on the backend, then redeploy/restart the API.
7. Re-test sign-in, signup, image upload and PWA install on the deployed URL.

### 3. Frontend on Netlify

1. [Netlify](https://app.netlify.com/start) → **Add new site → Import an existing project**.
2. **Base directory:** folder containing `package.json`; **Build command:** `npm run build`; **Publish directory:** `dist` (`netlify.toml` also sets these).
3. **Site configuration → Environment variables → Add a variable** (scope: All): `VITE_API_URL=https://<your-api-domain>`.
4. **Deploy site.** `netlify.toml` defines the SPA fallback (`/* → /index.html`, 200) and long-lived cache headers for hashed assets.
5. Add the Netlify domain to the backend's `CLIENT_ORIGINS` and `APP_URL`.

> Both platforms need the SPA rewrite so deep links like `/listings/<id>` resolve to `index.html`. Both configs are already in place.

---

## Environment variables

### Frontend (`.env.local`, Vercel, Netlify)

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:5000` or `https://campusbazaar-api.onrender.com` | Base URL of the CampusBazaar API. Must start with `http://` or `https://`. |

Local development reads `.env.local` (git-ignored). Vercel/Netlify inject the same variable at build time. Changing it requires a restart of `npm run dev` or a redeploy.

### Backend (`server/.env`, Render, Railway)

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | Yes | `development` locally, `production` on Render/Railway. |
| `PORT` | No | Defaults to `5000`; hosting providers inject it. |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string. |
| `MONGODB_DB` | No | Database name when the URI does not include one (default `campusbazaar`). |
| `JWT_SECRET` | Yes | Long random string (32+ chars enforced in production). |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`). |
| `CLIENT_ORIGINS` | Yes (prod) | Comma-separated exact frontend origins allowed by CORS. |
| `APP_URL` | Recommended | Frontend origin used in password-reset links. |
| `PUBLIC_BASE_URL` | Yes with local storage / recommended | Public URL of the API; used for local upload links and signed private previews. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Production | Leave blank to store uploads on local disk (development only). |
| `CLOUDINARY_FOLDER` | No | Root Cloudinary folder (default `campusbazaar`). |
| `UPLOAD_DIR` | No | Local-disk fallback directory (default `server/.uploads`). |
| `RESEND_API_KEY` | No | Enables real password-reset emails. |
| `EMAIL_FROM` | No | Verified Resend sender. |
| `EXPOSE_RESET_LINK` | No | Dev convenience; `true` only outside production. Never enable in production. |

See [`server/.env.example`](server/.env.example) for a copy-paste template and [`MONGODB_SETUP.md`](MONGODB_SETUP.md#10-environment-variables) for details.

---

## Security model

- **API-enforced authorization.** The browser never connects to MongoDB. Every Express route validates the JWT and reloads the fresh profile from the database, so role or verification changes take effect immediately. Admin routes require `is_admin` on the live profile.
- **Owner-only writes.**
  - Listings/requests: creation requires a completed onboarding profile; updates/deletes require ownership (or admin where supported by the API) and allowed-field validation.
  - Requests must honour `request_kind = 'free_note'` → `category = 'Free Notes'` and `budget = 0`; paid requests cannot use the Free Notes category.
  - Resources: uploads require a completed onboarding profile; delete is limited to the uploader (or admin). The public download counter is only changed through `POST /api/resources/:id/download`.
  - Reviews: one per reviewer/reviewee pair (submitting again updates the existing review); self-reviews are rejected; the reviewer/reviewee/created_at fields are never taken from client updates.
- **Contributor Karma is server-owned.** Resource creation awards +10 to the uploader and deletion subtracts 10 (minimum 0) inside the API. `PATCH /api/profiles/me` rejects `contributor_points`, so clients cannot set points. The badge is derived in the UI from `contributor_points >= 30` — there is no badge flag to forge.
- **No client-side privilege escalation.** `PATCH /api/profiles/me` rejects `is_admin`, `email`, `is_verified`, verification fields, `id_card_path`, rating stats, `contributor_points` and timestamps. Admin status changes only through `npm run make-admin` or direct database access; verification changes only through the admin endpoint after a Student ID is submitted.
- **Password hashes and tokens never leave the server.** `bcryptjs` hashes (10 rounds), reset-token hashes and session versions are stripped from every serialized profile. Password reset tokens are single-use, stored hashed, expire after 1 hour, and a successful reset invalidates all previously issued JWTs.
- **Storage isolation.**
  - `listing-images` — public, JPG/PNG/WebP ≤ 5 MB, uploads/deletes scoped to the caller's folder.
  - `study-resources` — public, PDF ≤ 10 MB, uploads/deletes scoped to the caller's folder. External Drive / YouTube links are validated `http(s)` URLs stored on the resource and never fetched or proxied by the API.
  - `id-cards` — **private**. Files are stored with private delivery (Cloudinary) or served only through HMAC-signed, expiring `/api/uploads/private` URLs (local disk); admins receive 2-hour signed URLs from `/api/admin/profiles`. Public static mounts never expose `id-cards`.
- **Upload ownership checks.** Create routes require `image_url`/`file_path` references to live in the caller's own storage folder, preventing users from attaching another student's file to their post.
- **No secrets in the client.** Only `VITE_API_URL` ships to the browser. Email addresses, WhatsApp numbers and Student ID paths are never included in public profile responses or listing cards; WhatsApp is only returned on detail endpoints for signed-in students to build a `wa.me` link.
- **Safe rendering.** React escapes all user content; no `dangerouslySetInnerHTML` is used. Links to external/private previews use `rel="noopener noreferrer"`.

---

## Before a real launch

- **Remove or change the demo accounts.** `server/src/scripts/seed.js` publishes known emails and the password `Campus123!`. Before going live, delete the demo profiles (and their listings, requests, resources, reviews) from MongoDB Atlas, or change their passwords.
- **Rotate credentials** if any secret was ever shared: `JWT_SECRET`, MongoDB database password, Cloudinary API secret and Resend key. Use a fresh Atlas user/password for production.
- **Staff the admin desk.** Promote at least two trusted admins (`npm run make-admin -- <email>`) before launch; nobody can approve Student IDs otherwise.
- **Review the Student ID storage.** Keep `id-cards` private in Cloudinary, never copy IDs to public folders or chats, and consider limiting retention of approved/rejected images according to your privacy policy.
- **Moderate the Study Vault.** Uploaded PDFs are public forever by design. Add a takedown/report process for copyrighted textbooks or personal data, and make sure external Drive/YouTube links are shared publicly rather than exposing private folders.
- **Email deliverability.** Verify your sending domain in Resend, set `EMAIL_FROM` to that domain, and never set `EXPOSE_RESET_LINK` in production.
- **Rate limiting / abuse monitoring.** Signup/login/password-reset routes are rate-limited per IP. Consider adding a WAF or CAPTCHA and reviewing unusual posting/review activity.
- **Check legal & privacy basics.** Publish terms and a privacy note explaining that you store university emails, WhatsApp numbers and Student ID photos for verification.
- **WhatsApp numbers** are user-entered and validated only by format (`^\+92[0-9]{10}$`). The app opens `wa.me` links; it does not send messages itself.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| “One step before launch” setup screen | `.env.local` is missing or `VITE_API_URL` is not an `http(s)` URL. Copy `.env.example` → `.env.local`, set the API URL, restart `npm run dev` (or set it in Vercel/Netlify and redeploy). |
| “Failed to fetch” in the browser | The API isn't running or `VITE_API_URL` points to the wrong place. Open `<VITE_API_URL>/api/health` directly. |
| Browser console CORS error | Add the exact frontend origin to `CLIENT_ORIGINS` on the backend and restart/redeploy it. |
| Sign-in fails for demo users | Run `npm run seed` inside `server/` against the right `MONGODB_URI`, and use the password `Campus123!`. |
| `/admin` says “Admins only” | Run `npm run make-admin -- your@email` from `server/`, then sign out and back in. |
| Student ID previews say “unavailable” | Signing is done server-side. Ensure the viewer is an admin, click **Refresh queue**, and check `PUBLIC_BASE_URL` (local disk) or the Cloudinary credentials. Approve/Reject still work without previews. |
| Student ID submit says “already verified” or “verified automatically” | `.edu.pk` accounts are auto-verified and never need an ID. Only personal-email accounts can submit. |
| Image upload fails | Use JPG, PNG or WebP under 5 MB. On production, verify Cloudinary credentials and `/api/health` showing `storage: "cloudinary"`. |
| PDF upload to the Study Vault fails | Use a real PDF under 10 MB. For links, use a full `https://` Google Drive / YouTube URL with sharing set to “Anyone with the link”. |
| Password reset email never arrives | In development that's expected without a Resend key — copy the link from the API console or the Forgot-password card. With Resend, verify the sending domain and use a sender on it. |
| Uploads vanish after a backend restart (Render/Railway) | You are on local-disk storage. Configure the Cloudinary variables; hosting disks are ephemeral. |
| Deep links 404 on refresh after deploy | Use the provided `vercel.json` or `netlify.toml` SPA rewrite; both need the project root to be the folder containing those files. |
| Service worker doesn't update / install button doesn't appear | Service workers require HTTPS or localhost and a production build. Use `npm run build && npm run preview`; hard-refresh once after a new deploy. |
| `npm run build` errors after changing dependencies | Delete `node_modules` and `package-lock.json`, then re-run `npm install`. |

More backend-specific troubleshooting (Atlas connectivity, Render cold starts, `mongodb-memory-server` downloads, Cloudinary signed URLs): [`MONGODB_SETUP.md`](MONGODB_SETUP.md#15-troubleshooting).

---

Built for Karachi's campuses — **CampusBazaar**.
