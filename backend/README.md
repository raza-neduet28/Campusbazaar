# CampusBazaar API (FastAPI)

FastAPI backend for CampusBazaar. It sits in front of the existing Supabase
PostgreSQL database and keeps the live stack on **Vercel + Supabase**:

| Concern | Owner |
| --- | --- |
| Student sign-up / sign-in, sessions, password reset | **Supabase Auth** (unchanged) |
| Image, Student ID and PDF uploads + signed URLs | **Supabase Storage** (unchanged) |
| Database tables, RLS policies, triggers, RPCs | **Supabase PostgreSQL** (unchanged `supabase/schema.sql`) |
| All reads / writes used by the app | **This FastAPI service** |

The API does not bypass your database rules. It connects as the Supabase
Postgres owner and, for every request, switches into the same
`authenticated` role + JWT claims that PostgREST uses (`SET LOCAL ROLE
authenticated` + `request.jwt.claims`). That means Row Level Security, the
moderation trigger, verification RPCs, rating refresh and Contributor Karma
triggers all keep working exactly as they do today.

```
React PWA (Vercel) ──► FastAPI /api/v1/*  ──► Supabase PostgreSQL (RLS)
        │
        ├──► Supabase Auth   (login, session, JWT)
        └──► Supabase Storage (listing images, Student IDs, PDFs)
```

## Endpoints

All endpoints are under `/api/v1` and (except `/health`) require
`Authorization: Bearer <supabase access token>`.

| Area | Method & path | Notes |
| --- | --- | --- |
| Meta | `GET /`, `GET /health` | Liveness + docs pointer |
| Profiles | `GET /profiles/me` | Returns the signed-in profile, creating a safe basic row if the trigger row is missing |
| | `PATCH /profiles/me` | Name, university, department, semester, WhatsApp, onboarding flag. Privilege fields are ignored |
| | `POST /profiles/me/student-id` | Calls `submit_student_id` RPC after the client uploads to `id-cards` |
| | `GET /profiles/me/posts` | Own listings, requests and resources (including pending / rejected) |
| | `GET /profiles/{id}/public` | Public fields only (no email / WhatsApp / Student ID path) |
| | `GET /profiles/{id}/overview` | Public profile + approved active listings + approved resources |
| Listings | `GET /listings` | `university`, `category`, `categories` (CSV), `search`, `sort=newest\|price_asc\|price_desc`, `rate_type`, `offers_free_demo`, `limit`, `offset` |
| | `GET /listings/{id}` | Owner/admin can see unapproved rows; others get 404 |
| | `POST /listings` | Onboarded students only; starts `pending` moderation |
| | `PATCH /listings/{id}/status` | Owner marks `active` / `sold` |
| | `DELETE /listings/{id}` | Owner deletes |
| | `GET /listings/tutor-bridge/{user_id}` | Free-to-paid tutor bridge (latest approved active Peer Tutoring listing) |
| Requests | `GET /requests` | `university`, `category`, `kind`, `search`, `limit`, `offset` |
| | `GET /requests/{id}` | Owner/admin can see unapproved rows |
| | `POST /requests` | Free-note requests are normalised to `Free Notes` + budget `0` |
| | `PATCH /requests/{id}/status` | Owner marks `open` / `fulfilled` |
| | `DELETE /requests/{id}` | Owner deletes |
| Resources | `GET /resources` | Approved resources with uploader; filters: `university`, `department`, `semester`, `course_name`, `resource_type`, `sort=newest\|downloads` |
| | `GET /resources/{id}` | Approved, or own/admin |
| | `POST /resources` | Any signed-in student; starts `pending` |
| | `DELETE /resources/{id}` | Uploader or admin (Karma adjusted by trigger) |
| | `POST /resources/{id}/download` | Calls `increment_resource_downloads` (approved only) |
| Reviews | `GET /reviews?reviewee_id=...` | Newest first |
| | `PUT /reviews` | Upsert one review per reviewer/reviewee; refreshes rating via trigger |
| | `DELETE /reviews/{id}` | Reviewer deletes own review |
| Admin | `GET /admin/profiles` | Admin only; queue for Student ID review |
| | `POST /admin/verifications/{user_id}/review` | `{approve, reason}` → calls `review_student_verification` RPC |
| | `GET /admin/content` | Admin only; listings + requests + resources with `kind`, `table`, `key` |
| | `PATCH /admin/content/{listing\|request\|resource}/{id}/moderation` | `{moderation_status: approved\|rejected, moderation_note}` |

Interactive docs: `http://localhost:8000/docs` while running locally.

## Local setup

Requirements: Python 3.12 and a Supabase project that already has
`supabase/schema.sql` applied.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
Copy-Item .env.example .env
# fill DATABASE_URL, SUPABASE_URL and (if HS256) SUPABASE_JWT_SECRET in backend/.env
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

Check it is alive: <http://localhost:8000/health>.

### Environment variables

| Variable | Required | Where to find it |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Supabase Dashboard → **Connect** → Connection string. Pooler (6543) or direct (5432). Use the `postgres` user (or a role that can `SET ROLE authenticated/anon`) and include the database password. |
| `SUPABASE_URL` | Yes | Project Settings → API → Project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_JWT_SECRET` | Only for legacy HS256 projects | Project Settings → API → JWT Secret. With Supabase's newer asymmetric signing keys leave it empty; the backend reads JWKS from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`. |
| `SUPABASE_JWT_AUDIENCE` | No | Defaults to `authenticated` |
| `SUPABASE_JWKS_URL` | No | Override only if you use a custom JWKS endpoint |
| `CORS_ORIGINS` | Yes in production | Comma-separated browser origins (local Vite + `https://campusbazaar01.vercel.app`) |
| `ENVIRONMENT` | No | `development` (default), `test` or `production` |
| `DATABASE_ECHO`, `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_RECYCLE_SECONDS` | No | Pool tuning |

> **Password note:** if your database password contains `@`, `:`, `/`, `#` or
> similar characters, URL-encode it in `DATABASE_URL` (for example `@` → `%40`).

## Tests

```powershell
cd backend
.\.venv\Scripts\pip install -r requirements-dev.txt
.\.venv\Scripts\python -m pytest -q
```

The suite spins up a real temporary PostgreSQL 16 server with `pgserver`,
applies `supabase/schema.sql` on top of a small Supabase shim (`auth.uid()`,
`auth.users`, `storage.objects`, `anon`/`authenticated` roles), and exercises
the API over HTTP: JWT verification, RLS visibility, sale/fulfilment rules,
moderation + contributor Karma triggers, Student ID verification RPCs, download
counter and review rating refresh. It does not touch your Supabase project.

## Deploying

The frontend stays on Vercel; host this folder as a separate Python web
service (Render, Railway, Fly.io, Azure, or any Docker host). The folder
includes `Dockerfile` and `Procfile`.

- **Build / root directory:** `backend`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'`
- Set the environment variables above, including
  `CORS_ORIGINS=https://campusbazaar01.vercel.app,http://localhost:5173`.
- After it is reachable, add `VITE_API_URL=https://<your-api-host>` to the
  Vercel project (Production + Preview) and redeploy the frontend.

### How the frontend switches over

`src/lib/api.js` checks `VITE_API_URL`. When it is set, the React pages call
this API. When it is **not** set, every page keeps using its existing Supabase
client calls, so the live Vercel deployment never breaks while the API is
being deployed. Uploads, signed Student ID URLs and authentication always stay
on Supabase.

## Security model

- Every request verifies the Supabase JWT (HS256 secret or JWKS) before any
  database work. Expired / forged tokens get 401.
- Database work runs inside a transaction that executes
  `SET LOCAL ROLE authenticated` and sets `request.jwt.claims` to the token's
  `sub`, `email`, metadata and role. PostgreSQL's own RLS policies, check
  constraints and triggers enforce access; the API only adds explicit owner
  filters as defence in depth.
- Admin endpoints double-check `profiles.is_admin` for the caller and the SQL
  RPCs/RLS check it again.
- `service_role` is never shipped to the browser and is not needed by this API.
- No secrets belong in `VITE_*` variables; `VITE_API_URL` is a public URL.

## Project layout

```
backend/
  app/
    main.py          FastAPI app factory, CORS, health, router mounting
    config.py        pydantic-settings configuration
    database.py      async engine + rls_transaction() helper
    security.py      Supabase JWT verification (HS256 + JWKS)
    dependencies.py  shared FastAPI dependencies and helpers
    errors.py        friendly error mapping for DB/RLS/constraint failures
    models.py        SQLAlchemy models mirroring supabase/schema.sql
    serializers.py   Response shapes matching the frontend's field selections
    schemas.py       Pydantic request validation matching DB constraints
    routers/         profiles, listings, requests, resources, reviews, admin
  tests/             PostgreSQL-backed integration tests
  requirements.txt / requirements-dev.txt
  .env.example / Dockerfile / Procfile
```
