-- ============================================================================
-- CampusBazaar — Karachi Student Marketplace & Peer-Tutoring Platform
-- Complete Supabase schema: tables, triggers, RPCs, RLS policies and storage.
-- Run this file once in: Supabase Dashboard → SQL Editor → New query → Run
-- It is safe to re-run (idempotent) on the same project.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  university text,
  department text,
  semester text,
  whatsapp text,
  onboarding_completed boolean not null default false,

  -- Verification
  is_verified boolean not null default false,
  verification_status text not null default 'none',
  verification_method text not null default 'none',
  id_card_path text,
  verification_rejection_reason text,
  verified_at timestamptz,

  -- Platform role
  is_admin boolean not null default false,

  -- Denormalised review stats (maintained by trigger)
  rating_average numeric(3, 2) not null default 0,
  rating_count integer not null default 0,

  -- Free Study Vault contributions (maintained by trigger, +10 per upload).
  -- 30+ points (3+ uploads) earns the Top Contributor badge in the app.
  contributor_points integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_university_check
    check (university is null or university in ('NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria', 'Other')),
  constraint profiles_whatsapp_check
    check (whatsapp is null or whatsapp ~ '^\+92[0-9]{10}$'),
  constraint profiles_verification_status_check
    check (verification_status in ('none', 'pending', 'approved', 'rejected')),
  constraint profiles_verification_method_check
    check (verification_method in ('none', 'edu_email', 'student_id')),
  constraint profiles_rating_average_check
    check (rating_average >= 0 and rating_average <= 5),
  constraint profiles_rating_count_check
    check (rating_count >= 0),
  constraint profiles_contributor_points_check
    check (contributor_points >= 0)
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  university text not null,
  price numeric(12, 0) not null,
  image_url text,

  -- Tutoring fields (only populated when category = 'Peer Tutoring')
  subjects_taught text,
  rate_type text,
  mode text,
  offers_free_demo boolean not null default false,

  status text not null default 'active',

  -- Admin approval: new posts stay hidden until an admin approves them.
  moderation_status text not null default 'pending',
  moderation_note text,
  moderated_at timestamptz,
  moderated_by uuid references public.profiles (id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint listings_moderation_status_check
    check (moderation_status in ('pending', 'approved', 'rejected')),
  constraint listings_title_check
    check (char_length(btrim(title)) between 3 and 100),
  constraint listings_description_check
    check (char_length(btrim(description)) between 10 and 2000),
  constraint listings_category_check
    check (category in (
      'Used Books',
      'Lab & Engineering Kits',
      'Campus Services',
      'Short-Term Rent',
      'Tech & Hostel',
      'Peer Tutoring',
      -- Legacy paid-notes category: kept so old rows stay valid, hidden in the app.
      'Digital Notes & Past Papers'
    )),
  constraint listings_university_check
    check (university in ('NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria', 'Other')),
  constraint listings_price_check
    check (price >= 0),
  constraint listings_status_check
    check (status in ('active', 'sold')),
  constraint listings_rate_type_check
    check (rate_type is null or rate_type in ('per_hour', 'per_session', 'crash_course')),
  constraint listings_mode_check
    check (mode is null or mode in ('online', 'on_campus', 'both')),
  constraint listings_tutoring_fields_check
    check (
      (
        category = 'Peer Tutoring'
        and subjects_taught is not null
        and char_length(btrim(subjects_taught)) > 0
        and rate_type is not null
        and mode is not null
      )
      or (
        category <> 'Peer Tutoring'
        and subjects_taught is null
        and rate_type is null
        and mode is null
        and offers_free_demo = false
      )
    )
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  university text not null,
  budget numeric(12, 0) not null,
  image_url text,

  -- Preferred tutoring details (only populated when category = 'Peer Tutoring')
  subjects_taught text,
  rate_type text,
  mode text,

  -- 'free_note' = Wanted Board request for free notes/past papers (category
  -- 'Free Notes', budget 0). 'paid' = paid item or tutor request.
  request_kind text not null default 'paid',

  status text not null default 'open',

  -- Admin approval: new posts stay hidden until an admin approves them.
  moderation_status text not null default 'pending',
  moderation_note text,
  moderated_at timestamptz,
  moderated_by uuid references public.profiles (id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint requests_moderation_status_check
    check (moderation_status in ('pending', 'approved', 'rejected')),
  constraint requests_title_check
    check (char_length(btrim(title)) between 3 and 100),
  constraint requests_description_check
    check (char_length(btrim(description)) between 10 and 2000),
  constraint requests_category_check
    check (category in (
      'Used Books',
      'Lab & Engineering Kits',
      'Campus Services',
      'Short-Term Rent',
      'Tech & Hostel',
      'Peer Tutoring',
      'Free Notes',
      -- Legacy paid-notes category: kept so old rows stay valid, hidden in the app.
      'Digital Notes & Past Papers'
    )),
  constraint requests_university_check
    check (university in ('NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria', 'Other')),
  constraint requests_budget_check
    check (budget >= 0),
  constraint requests_status_check
    check (status in ('open', 'fulfilled')),
  constraint requests_rate_type_check
    check (rate_type is null or rate_type in ('per_hour', 'per_session', 'crash_course')),
  constraint requests_mode_check
    check (mode is null or mode in ('online', 'on_campus', 'both')),
  constraint requests_tutoring_fields_check
    check (
      (
        category = 'Peer Tutoring'
        and subjects_taught is not null
        and char_length(btrim(subjects_taught)) > 0
        and rate_type is not null
        and mode is not null
      )
      or (
        category <> 'Peer Tutoring'
        and subjects_taught is null
        and rate_type is null
        and mode is null
      )
    ),
  constraint requests_request_kind_check
    check (request_kind in ('free_note', 'paid')),
  constraint requests_kind_category_check
    check (
      (request_kind = 'free_note' and category = 'Free Notes' and budget = 0)
      or (request_kind = 'paid' and category <> 'Free Notes')
    )
);

-- 100% free community study resources — completely separate from paid listings.
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  university text not null,
  department text not null,
  semester integer not null,
  course_name text not null,
  resource_type text not null,
  file_or_link_url text not null,
  is_external_link boolean not null default false,
  downloads_count integer not null default 0,
  uploaded_by uuid not null,

  -- Admin approval: new resources stay hidden until an admin approves them.
  moderation_status text not null default 'pending',
  moderation_note text,
  moderated_at timestamptz,
  moderated_by uuid references public.profiles (id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint resources_moderation_status_check
    check (moderation_status in ('pending', 'approved', 'rejected')),
  constraint resources_uploaded_by_fkey
    foreign key (uploaded_by) references public.profiles (id) on delete cascade,
  constraint resources_title_check
    check (char_length(btrim(title)) between 3 and 120),
  constraint resources_description_check
    check (char_length(description) <= 2000),
  constraint resources_university_check
    check (university in ('NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria')),
  constraint resources_department_check
    check (char_length(btrim(department)) between 2 and 80),
  constraint resources_semester_check
    check (semester between 1 and 8),
  constraint resources_course_name_check
    check (char_length(btrim(course_name)) between 2 and 100),
  constraint resources_type_check
    check (resource_type in (
      'Note',
      'Past Paper',
      'Lecture Slides',
      'Lab Manual',
      'YouTube Playlist'
    )),
  constraint resources_url_check
    check (char_length(btrim(file_or_link_url)) between 3 and 2000),
  constraint resources_downloads_count_check
    check (downloads_count >= 0)
);

-- Bring databases created with the original MVP schema up to date when this
-- file is re-run. On a fresh project these are harmless duplicates.
alter table public.profiles
  add column if not exists contributor_points integer not null default 0;
alter table public.requests
  add column if not exists request_kind text not null default 'paid';

alter table public.profiles drop constraint if exists profiles_contributor_points_check;
alter table public.profiles
  add constraint profiles_contributor_points_check check (contributor_points >= 0);

alter table public.listings drop constraint if exists listings_category_check;
alter table public.listings
  add constraint listings_category_check check (category in (
    'Used Books', 'Lab & Engineering Kits', 'Campus Services', 'Short-Term Rent',
    'Tech & Hostel', 'Peer Tutoring', 'Digital Notes & Past Papers'
  ));

alter table public.requests drop constraint if exists requests_category_check;
alter table public.requests
  add constraint requests_category_check check (category in (
    'Used Books', 'Lab & Engineering Kits', 'Campus Services', 'Short-Term Rent',
    'Tech & Hostel', 'Peer Tutoring', 'Free Notes', 'Digital Notes & Past Papers'
  ));

alter table public.requests drop constraint if exists requests_request_kind_check;
alter table public.requests
  add constraint requests_request_kind_check check (request_kind in ('free_note', 'paid'));

alter table public.requests drop constraint if exists requests_kind_category_check;
alter table public.requests
  add constraint requests_kind_category_check check (
    (request_kind = 'free_note' and category = 'Free Notes' and budget = 0)
    or (request_kind = 'paid' and category <> 'Free Notes')
  );

-- Admin approval upgrade for databases created before moderation existed.
-- Fresh installs already have the columns above, so every statement below is
-- a harmless no-op there. Existing rows are treated as already approved so
-- the live site is never emptied by this upgrade.
alter table public.listings add column if not exists moderation_status text;
alter table public.listings add column if not exists moderation_note text;
alter table public.listings add column if not exists moderated_at timestamptz;
alter table public.listings add column if not exists moderated_by uuid references public.profiles (id) on delete set null;

alter table public.requests add column if not exists moderation_status text;
alter table public.requests add column if not exists moderation_note text;
alter table public.requests add column if not exists moderated_at timestamptz;
alter table public.requests add column if not exists moderated_by uuid references public.profiles (id) on delete set null;

alter table public.resources add column if not exists moderation_status text;
alter table public.resources add column if not exists moderation_note text;
alter table public.resources add column if not exists moderated_at timestamptz;
alter table public.resources add column if not exists moderated_by uuid references public.profiles (id) on delete set null;

update public.listings set moderation_status = 'approved' where moderation_status is null;
update public.requests set moderation_status = 'approved' where moderation_status is null;
update public.resources set moderation_status = 'approved' where moderation_status is null;

alter table public.listings
  alter column moderation_status set default 'pending',
  alter column moderation_status set not null;
alter table public.requests
  alter column moderation_status set default 'pending',
  alter column moderation_status set not null;
alter table public.resources
  alter column moderation_status set default 'pending',
  alter column moderation_status set not null;

alter table public.listings drop constraint if exists listings_moderation_status_check;
alter table public.listings
  add constraint listings_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'rejected'));
alter table public.requests drop constraint if exists requests_moderation_status_check;
alter table public.requests
  add constraint requests_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'rejected'));
alter table public.resources drop constraint if exists resources_moderation_status_check;
alter table public.resources
  add constraint resources_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'rejected'));

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null,
  comment text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint reviews_rating_check check (rating between 1 and 5),
  constraint reviews_comment_check check (char_length(btrim(comment)) between 3 and 600),
  constraint reviews_no_self_review check (reviewer_id <> reviewee_id),
  constraint reviews_one_per_student unique (reviewer_id, reviewee_id)
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES
-- ----------------------------------------------------------------------------

create index if not exists listings_status_created_idx on public.listings (status, created_at desc);
create index if not exists listings_category_idx on public.listings (category);
create index if not exists listings_university_idx on public.listings (university);
create index if not exists listings_user_id_idx on public.listings (user_id);
create index if not exists listings_price_idx on public.listings (price);

create index if not exists requests_status_created_idx on public.requests (status, created_at desc);
create index if not exists requests_category_idx on public.requests (category);
create index if not exists requests_university_idx on public.requests (university);
create index if not exists requests_user_id_idx on public.requests (user_id);

create index if not exists resources_folder_idx
  on public.resources (university, department, semester, created_at desc);
create index if not exists resources_type_idx on public.resources (resource_type);
create index if not exists resources_course_idx on public.resources (course_name);
create index if not exists resources_uploader_idx on public.resources (uploaded_by);
create index if not exists resources_downloads_idx on public.resources (downloads_count desc);

create index if not exists reviews_reviewee_created_idx on public.reviews (reviewee_id, created_at desc);
create index if not exists reviews_reviewer_idx on public.reviews (reviewer_id);

create index if not exists profiles_verification_status_idx on public.profiles (verification_status);
create index if not exists profiles_university_idx on public.profiles (university);

create index if not exists listings_moderation_idx on public.listings (moderation_status, created_at desc);
create index if not exists requests_moderation_idx on public.requests (moderation_status, created_at desc);
create index if not exists resources_moderation_idx on public.resources (moderation_status, created_at desc);

-- ----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Security-definer admin check used by RLS policies and storage policies.
-- Reading profiles here avoids recursive RLS evaluation on public.profiles.
create or replace function public.is_admin(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = p_user_id),
    false
  );
$$;

-- New auth user → profile row. Signups with a *.edu.pk email are verified instantly.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(new.email, '')));
  v_is_edu boolean := v_email ~ '^[^@\s]+@[^@\s]+\.edu\.pk$';
  v_full_name text := left(
    coalesce(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''), split_part(v_email, '@', 1)),
    100
  );
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    is_verified,
    verification_status,
    verification_method,
    verified_at
  )
  values (
    new.id,
    v_email,
    v_full_name,
    v_is_edu,
    case when v_is_edu then 'approved' else 'none' end,
    case when v_is_edu then 'edu_email' else 'none' end,
    case when v_is_edu then now() else null end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Regular signed-in students may edit their profile, but must never be able to
-- grant themselves verification, admin rights or fake rating stats via REST.
-- SECURITY DEFINER RPCs (which run as the function owner) bypass this guard.
create or replace function public.protect_profile_sensitive_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if public.is_admin(auth.uid()) then
    -- Admins can moderate verification fields, but cannot promote new admins
    -- or award contributor points from the client. Use SQL editor / service
    -- role for role changes.
    new.is_admin := old.is_admin;
    new.contributor_points := old.contributor_points;
    return new;
  end if;

  new.is_admin := old.is_admin;
  new.email := old.email;
  new.is_verified := old.is_verified;
  new.verification_status := old.verification_status;
  new.verification_method := old.verification_method;
  new.id_card_path := old.id_card_path;
  new.verification_rejection_reason := old.verification_rejection_reason;
  new.verified_at := old.verified_at;
  new.rating_average := old.rating_average;
  new.rating_count := old.rating_count;
  new.contributor_points := old.contributor_points;
  new.created_at := old.created_at;
  return new;
end;
$$;

-- Keep rating_average / rating_count on profiles in sync with reviews.
create or replace function public.refresh_profile_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reviewee uuid;
  v_other uuid;
begin
  if tg_op = 'DELETE' then
    v_reviewee := old.reviewee_id;
  else
    v_reviewee := new.reviewee_id;
  end if;

  update public.profiles p
  set
    rating_average = coalesce(
      (select round(avg(r.rating)::numeric, 2) from public.reviews r where r.reviewee_id = v_reviewee),
      0
    ),
    rating_count = (
      select count(*)::integer from public.reviews r where r.reviewee_id = v_reviewee
    )
  where p.id = v_reviewee;

  -- If an admin ever moves a review between students, refresh the old target too.
  if tg_op = 'UPDATE' and old.reviewee_id is distinct from new.reviewee_id then
    v_other := old.reviewee_id;
    update public.profiles p
    set
      rating_average = coalesce(
        (select round(avg(r.rating)::numeric, 2) from public.reviews r where r.reviewee_id = v_other),
        0
      ),
      rating_count = (
        select count(*)::integer from public.reviews r where r.reviewee_id = v_other
      )
    where p.id = v_other;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- A review's author and target are immutable for regular users; only rating and
-- comment can be edited. Admins keep full control for moderation.
create or replace function public.protect_review_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') or public.is_admin(auth.uid()) then
    return new;
  end if;

  new.reviewer_id := old.reviewer_id;
  new.reviewee_id := old.reviewee_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

-- Content moderation guard: regular students can never set their own
-- moderation fields. New posts start as 'pending', and editing the public
-- content of an approved/rejected post sends it back for review. Status-only
-- changes (marking sold / fulfilled) keep the current approval. Admins and the
-- SQL editor / service role bypass this guard.
create or replace function public.enforce_post_moderation()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_content_changed boolean := false;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if public.is_admin(auth.uid()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.moderation_status := 'pending';
    new.moderation_note := null;
    new.moderated_at := null;
    new.moderated_by := null;
    return new;
  end if;

  -- Regular owner update: never let moderation metadata be changed directly.
  new.moderation_status := old.moderation_status;
  new.moderation_note := old.moderation_note;
  new.moderated_at := old.moderated_at;
  new.moderated_by := old.moderated_by;

  if tg_table_name = 'listings' then
    v_content_changed := (
      new.title, new.description, new.category, new.university, new.price,
      new.image_url, new.subjects_taught, new.rate_type, new.mode,
      new.offers_free_demo
    ) is distinct from (
      old.title, old.description, old.category, old.university, old.price,
      old.image_url, old.subjects_taught, old.rate_type, old.mode,
      old.offers_free_demo
    );
  elsif tg_table_name = 'requests' then
    v_content_changed := (
      new.title, new.description, new.category, new.university, new.budget,
      new.image_url, new.subjects_taught, new.rate_type, new.mode,
      new.request_kind
    ) is distinct from (
      old.title, old.description, old.category, old.university, old.budget,
      old.image_url, old.subjects_taught, old.rate_type, old.mode,
      old.request_kind
    );
  elsif tg_table_name = 'resources' then
    v_content_changed := (
      new.title, new.description, new.university, new.department,
      new.semester, new.course_name, new.resource_type,
      new.file_or_link_url, new.is_external_link
    ) is distinct from (
      old.title, old.description, old.university, old.department,
      old.semester, old.course_name, old.resource_type,
      old.file_or_link_url, old.is_external_link
    );
  end if;

  if v_content_changed then
    new.moderation_status := 'pending';
    new.moderation_note := null;
    new.moderated_at := null;
    new.moderated_by := null;
  end if;

  return new;
end;
$$;

-- An approved Study Vault resource earns its uploader +10 Contributor Karma;
-- pending or rejected resources earn nothing, and losing approval takes the
-- points back. 30 points (3 approved uploads) earns the Top Contributor badge.
-- SECURITY DEFINER so it can update profiles despite RLS.
create or replace function public.handle_resource_contributor_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.moderation_status = 'approved' then
      update public.profiles
      set contributor_points = contributor_points + 10
      where id = new.uploaded_by;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.moderation_status = 'approved' then
      update public.profiles
      set contributor_points = greatest(contributor_points - 10, 0)
      where id = old.uploaded_by;
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if new.uploaded_by is distinct from old.uploaded_by then
      if old.moderation_status = 'approved' then
        update public.profiles
        set contributor_points = greatest(contributor_points - 10, 0)
        where id = old.uploaded_by;
      end if;
      if new.moderation_status = 'approved' then
        update public.profiles
        set contributor_points = contributor_points + 10
        where id = new.uploaded_by;
      end if;
    elsif old.moderation_status is distinct from new.moderation_status then
      if new.moderation_status = 'approved' then
        update public.profiles
        set contributor_points = contributor_points + 10
        where id = new.uploaded_by;
      else
        update public.profiles
        set contributor_points = greatest(contributor_points - 10, 0)
        where id = new.uploaded_by;
      end if;
    end if;
    return new;
  end if;

  return new;
end;
$$;

-- Backfill contributor points deterministically: 10 per approved resource
-- (safe on fresh installs where the table is empty).
update public.profiles p
set contributor_points = coalesce(
  (
    select count(*)::integer * 10
    from public.resources r
    where r.uploaded_by = p.id
      and r.moderation_status = 'approved'
  ),
  0
);

-- ----------------------------------------------------------------------------
-- 4. TRIGGERS
-- ----------------------------------------------------------------------------

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

drop trigger if exists profiles_protect_sensitive_fields on public.profiles;
create trigger profiles_protect_sensitive_fields
  before update on public.profiles
  for each row
  execute function public.protect_profile_sensitive_fields();

drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at
  before update on public.listings
  for each row
  execute function public.set_updated_at();

drop trigger if exists listings_enforce_moderation on public.listings;
create trigger listings_enforce_moderation
  before insert or update on public.listings
  for each row
  execute function public.enforce_post_moderation();

drop trigger if exists requests_set_updated_at on public.requests;
create trigger requests_set_updated_at
  before update on public.requests
  for each row
  execute function public.set_updated_at();

drop trigger if exists requests_enforce_moderation on public.requests;
create trigger requests_enforce_moderation
  before insert or update on public.requests
  for each row
  execute function public.enforce_post_moderation();

drop trigger if exists reviews_set_updated_at on public.reviews;
create trigger reviews_set_updated_at
  before update on public.reviews
  for each row
  execute function public.set_updated_at();

drop trigger if exists reviews_protect_fields on public.reviews;
create trigger reviews_protect_fields
  before update on public.reviews
  for each row
  execute function public.protect_review_fields();

drop trigger if exists reviews_refresh_profile_rating on public.reviews;
create trigger reviews_refresh_profile_rating
  after insert or update or delete on public.reviews
  for each row
  execute function public.refresh_profile_rating();

drop trigger if exists resources_set_updated_at on public.resources;
create trigger resources_set_updated_at
  before update on public.resources
  for each row
  execute function public.set_updated_at();

drop trigger if exists resources_enforce_moderation on public.resources;
create trigger resources_enforce_moderation
  before insert or update on public.resources
  for each row
  execute function public.enforce_post_moderation();

drop trigger if exists resources_contributor_points on public.resources;
create trigger resources_contributor_points
  after insert or update or delete on public.resources
  for each row
  execute function public.handle_resource_contributor_points();

-- ----------------------------------------------------------------------------
-- 5. SECURITY-DEFINER RPCs CALLED BY THE APP
-- ----------------------------------------------------------------------------

-- A non-.edu.pk student uploads a Student ID to the private id-cards bucket,
-- then calls this RPC to move their profile into "pending" review.
create or replace function public.submit_student_id(p_storage_path text)
returns public.profiles
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_path text := btrim(coalesce(p_storage_path, ''));
begin
  if v_uid is null then
    raise exception 'You must be signed in to submit a Student ID.' using errcode = '28000';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    raise exception 'Student profile not found.';
  end if;

  if v_profile.is_verified or v_profile.verification_status = 'approved' then
    raise exception 'Your profile is already verified.';
  end if;

  if v_profile.verification_method = 'edu_email' then
    raise exception 'University email accounts are verified automatically.';
  end if;

  if v_path = '' then
    raise exception 'A Student ID image is required.';
  end if;

  if split_part(v_path, '/', 1) <> v_uid::text then
    raise exception 'Invalid Student ID upload path.';
  end if;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'id-cards' and o.name = v_path
  ) then
    raise exception 'The uploaded Student ID image could not be found. Please try again.';
  end if;

  update public.profiles
  set
    id_card_path = v_path,
    verification_status = 'pending',
    verification_method = 'student_id',
    is_verified = false,
    verification_rejection_reason = null,
    verified_at = null
  where id = v_uid
  returning * into v_profile;

  return v_profile;
end;
$$;

-- Admin-only: approve or reject a pending Student ID.
create or replace function public.review_student_verification(
  p_user_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_admin is null or not public.is_admin(v_admin) then
    raise exception 'Admin access is required for this action.' using errcode = '42501';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'Student profile not found.';
  end if;

  if p_approve then
    if v_profile.verification_status <> 'approved' and v_profile.id_card_path is null then
      raise exception 'There is no Student ID on file to approve.';
    end if;

    update public.profiles
    set
      is_verified = true,
      verification_status = 'approved',
      verification_method = case
        when v_profile.verification_method = 'none' then 'student_id'
        else v_profile.verification_method
      end,
      verification_rejection_reason = null,
      verified_at = coalesce(v_profile.verified_at, now())
    where id = p_user_id
    returning * into v_profile;
  else
    update public.profiles
    set
      is_verified = false,
      verification_status = 'rejected',
      verification_rejection_reason = coalesce(
        nullif(btrim(coalesce(p_reason, '')), ''),
        'The uploaded Student ID could not be verified.'
      ),
      verified_at = null
    where id = p_user_id
    returning * into v_profile;
  end if;

  return v_profile;
end;
$$;

-- Public download counter for Study Vault resources. Readers cannot UPDATE
-- resources directly (RLS only allows the uploader/admin), so the "Open /
-- Download" button calls this SECURITY DEFINER RPC to bump downloads_count.
create or replace function public.increment_resource_downloads(p_resource_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.resources
  set downloads_count = downloads_count + 1
  where id = p_resource_id
    and moderation_status = 'approved'
  returning downloads_count into v_count;

  return coalesce(v_count, 0);
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.requests enable row level security;
alter table public.reviews enable row level security;
alter table public.resources enable row level security;

-- ------------------------------- profiles ----------------------------------

drop policy if exists "Profiles are viewable by signed-in students" on public.profiles;
create policy "Profiles are viewable by signed-in students"
  on public.profiles for select
  to authenticated
  using (true);

-- Safe fallback if the auth trigger could not create a profile. Elevated fields
-- are pinned to their defaults; verification/admin changes only happen via RPC
-- or the SQL editor. Drop any pre-existing INSERT policy on profiles first so
-- an older, less strict policy can never linger and bypass contributor_points.
do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and cmd = 'INSERT'
  loop
    execute format('drop policy if exists %I on public.profiles', pol.policyname);
  end loop;
end $$;

create policy "Students can create their own basic profile"
  on public.profiles for insert
  to authenticated
  with check (
    id = (select auth.uid())
    and is_admin = false
    and is_verified = false
    and verification_status = 'none'
    and verification_method = 'none'
    and id_card_path is null
    and verified_at is null
    and rating_average = 0
    and rating_count = 0
    and contributor_points = 0
  );

drop policy if exists "Students can update own profile and admins can moderate" on public.profiles;
create policy "Students can update own profile and admins can moderate"
  on public.profiles for update
  to authenticated
  using (
    id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  )
  with check (
    id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

-- ------------------------------- listings ----------------------------------

drop policy if exists "Listings are viewable by signed-in students" on public.listings;
create policy "Listings are viewable by signed-in students"
  on public.listings for select
  to authenticated
  using (
    moderation_status = 'approved'
    or user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Onboarded students can create listings" on public.listings;
create policy "Onboarded students can create listings"
  on public.listings for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (moderation_status = 'pending' or public.is_admin((select auth.uid())))
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.onboarding_completed = true
    )
  );

drop policy if exists "Owners and admins can update listings" on public.listings;
create policy "Owners and admins can update listings"
  on public.listings for update
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Owners and admins can delete listings" on public.listings;
create policy "Owners and admins can delete listings"
  on public.listings for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

-- ------------------------------- requests ----------------------------------

drop policy if exists "Requests are viewable by signed-in students" on public.requests;
create policy "Requests are viewable by signed-in students"
  on public.requests for select
  to authenticated
  using (
    moderation_status = 'approved'
    or user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Onboarded students can create requests" on public.requests;
create policy "Onboarded students can create requests"
  on public.requests for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (moderation_status = 'pending' or public.is_admin((select auth.uid())))
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.onboarding_completed = true
    )
  );

drop policy if exists "Owners and admins can update requests" on public.requests;
create policy "Owners and admins can update requests"
  on public.requests for update
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Owners and admins can delete requests" on public.requests;
create policy "Owners and admins can delete requests"
  on public.requests for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

-- ------------------------------- reviews -----------------------------------

drop policy if exists "Reviews are viewable by signed-in students" on public.reviews;
create policy "Reviews are viewable by signed-in students"
  on public.reviews for select
  to authenticated
  using (true);

drop policy if exists "Students can review another student once" on public.reviews;
create policy "Students can review another student once"
  on public.reviews for insert
  to authenticated
  with check (
    reviewer_id = (select auth.uid())
    and reviewer_id <> reviewee_id
  );

drop policy if exists "Reviewers and admins can update reviews" on public.reviews;
create policy "Reviewers and admins can update reviews"
  on public.reviews for update
  to authenticated
  using (
    reviewer_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  )
  with check (
    reviewer_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Reviewers and admins can delete reviews" on public.reviews;
create policy "Reviewers and admins can delete reviews"
  on public.reviews for delete
  to authenticated
  using (
    reviewer_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

-- ------------------------------- resources ---------------------------------
-- Free Study Vault: public read, authenticated insert, owner/admin manage.

-- Split into two policies: anon has no EXECUTE on is_admin(), so the public
-- policy never calls it, while signed-in uploaders/admins get a second OR branch.
drop policy if exists "Resources are publicly readable" on public.resources;
drop policy if exists "Approved resources are publicly readable" on public.resources;
drop policy if exists "Uploaders and admins can view pending resources" on public.resources;

create policy "Approved resources are publicly readable"
  on public.resources for select
  to anon, authenticated
  using (moderation_status = 'approved');

create policy "Uploaders and admins can view pending resources"
  on public.resources for select
  to authenticated
  using (
    uploaded_by = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Authenticated students can share resources" on public.resources;
create policy "Authenticated students can share resources"
  on public.resources for insert
  to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and (moderation_status = 'pending' or public.is_admin((select auth.uid())))
  );

drop policy if exists "Uploaders and admins can update resources" on public.resources;
create policy "Uploaders and admins can update resources"
  on public.resources for update
  to authenticated
  using (
    uploaded_by = (select auth.uid())
    or public.is_admin((select auth.uid()))
  )
  with check (
    uploaded_by = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

drop policy if exists "Uploaders and admins can delete resources" on public.resources;
create policy "Uploaders and admins can delete resources"
  on public.resources for delete
  to authenticated
  using (
    uploaded_by = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

-- ----------------------------------------------------------------------------
-- 7. TABLE & FUNCTION PRIVILEGES
-- ----------------------------------------------------------------------------

revoke all on table public.profiles, public.listings, public.requests, public.reviews from anon;
revoke all on table public.profiles, public.listings, public.requests, public.reviews from public;
grant select, insert, update, delete on table public.profiles, public.listings, public.requests, public.reviews to authenticated;
grant all on table public.profiles, public.listings, public.requests, public.reviews to service_role;

-- Resources are readable without signing in; writes need an authenticated user.
revoke all on table public.resources from anon;
revoke all on table public.resources from public;
grant select on table public.resources to anon, authenticated;
grant insert, update, delete on table public.resources to authenticated;
grant all on table public.resources to service_role;

revoke all on function public.is_admin(uuid) from public;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

revoke all on function public.submit_student_id(text) from public;
grant execute on function public.submit_student_id(text) to authenticated;

revoke all on function public.review_student_verification(uuid, boolean, text) from public;
grant execute on function public.review_student_verification(uuid, boolean, text) to authenticated;

revoke all on function public.increment_resource_downloads(uuid) from public;
grant execute on function public.increment_resource_downloads(uuid)
  to anon, authenticated, service_role;

revoke all on function public.handle_new_user() from public;
revoke all on function public.set_updated_at() from public;
revoke all on function public.protect_profile_sensitive_fields() from public;
revoke all on function public.refresh_profile_rating() from public;
revoke all on function public.protect_review_fields() from public;
revoke all on function public.enforce_post_moderation() from public;
revoke all on function public.handle_resource_contributor_points() from public;

-- ----------------------------------------------------------------------------
-- 8. STORAGE BUCKETS & POLICIES
--    listing-images  → public read, owner-folder writes (max 5 MB images)
--    id-cards        → private, owner + admin read only
--    study-resources → public read, owner-folder writes (PDF only, max 10 MB)
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('id-cards', 'id-cards', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('study-resources', 'study-resources', true, 10485760, array['application/pdf'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- listing-images policies
drop policy if exists "Listing images are publicly readable" on storage.objects;
create policy "Listing images are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'listing-images');

drop policy if exists "Students can upload listing images to their folder" on storage.objects;
create policy "Students can upload listing images to their folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Students can update listing images in their folder" on storage.objects;
create policy "Students can update listing images in their folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Students can delete listing images in their folder" on storage.objects;
create policy "Students can delete listing images in their folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- id-cards policies (private bucket)
drop policy if exists "Students can upload their own Student ID" on storage.objects;
create policy "Students can upload their own Student ID"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'id-cards'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Students and admins can view Student IDs" on storage.objects;
create policy "Students and admins can view Student IDs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'id-cards'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin((select auth.uid()))
    )
  );

drop policy if exists "Students can update their own Student ID upload" on storage.objects;
create policy "Students can update their own Student ID upload"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'id-cards'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'id-cards'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Students and admins can delete Student ID uploads" on storage.objects;
create policy "Students and admins can delete Student ID uploads"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'id-cards'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin((select auth.uid()))
    )
  );

-- study-resources policies (public bucket, PDFs up to 10 MB)
drop policy if exists "Study resources are publicly readable" on storage.objects;
create policy "Study resources are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'study-resources');

drop policy if exists "Students can upload study resources to their folder" on storage.objects;
create policy "Students can upload study resources to their folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'study-resources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Students can update study resources in their folder" on storage.objects;
create policy "Students can update study resources in their folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'study-resources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'study-resources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Students can delete study resources in their folder" on storage.objects;
create policy "Students can delete study resources in their folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'study-resources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Ask PostgREST to pick up the new tables/functions immediately.
notify pgrst, 'reload schema';
