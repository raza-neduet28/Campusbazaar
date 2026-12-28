-- ============================================================================
-- CampusBazaar — Upgrade 001: Free Study Vault & Free-vs-Paid separation
--
-- Run this ONCE in: Supabase Dashboard → SQL Editor → New query → Run
-- Target: a project that already has the original supabase/schema.sql applied.
-- Safe to re-run. Fresh installs can simply run the updated supabase/schema.sql.
--
-- What it does
--   1. Adds profiles.contributor_points (+10 per upload, 30 = Top Contributor)
--   2. Adds requests.request_kind ('paid' | 'free_note')
--   3. Refreshes the category taxonomy (adds 'Campus Services', 'Free Notes')
--   4. Creates the public.resources table + indexes + updated_at trigger
--   5. Adds the contributor-points trigger + backfills existing totals
--   6. Adds increment_resource_downloads() RPC (safe public download counter)
--   7. Enables RLS: public read, authenticated insert, owner/admin update+delete
--   8. Creates the public 'study-resources' bucket (PDF only, max 10 MB)
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. PROFILES — contributor points
-- ----------------------------------------------------------------------------

alter table public.profiles
  add column if not exists contributor_points integer not null default 0;

alter table public.profiles
  drop constraint if exists profiles_contributor_points_check;
alter table public.profiles
  add constraint profiles_contributor_points_check
  check (contributor_points >= 0);

-- ----------------------------------------------------------------------------
-- 2. REQUESTS — free note request vs paid request
-- ----------------------------------------------------------------------------

alter table public.requests
  add column if not exists request_kind text not null default 'paid';

alter table public.requests
  drop constraint if exists requests_request_kind_check;
alter table public.requests
  add constraint requests_request_kind_check
  check (request_kind in ('free_note', 'paid'));

-- ----------------------------------------------------------------------------
-- 3. CATEGORY TAXONOMY
--    Marketplace: Used Books, Lab & Engineering Kits, Tech & Hostel,
--                 Short-Term Rent, Campus Services
--    Tutors:      Peer Tutoring
--    Requests:    the above + Free Notes
--    'Digital Notes & Past Papers' is kept ONLY so legacy paid-notes rows stay
--    valid; the app hides it from every feed and picker.
-- ----------------------------------------------------------------------------

alter table public.listings
  drop constraint if exists listings_category_check;
alter table public.listings
  add constraint listings_category_check
  check (category in (
    'Used Books',
    'Lab & Engineering Kits',
    'Campus Services',
    'Short-Term Rent',
    'Tech & Hostel',
    'Peer Tutoring',
    'Digital Notes & Past Papers'
  ));

alter table public.requests
  drop constraint if exists requests_category_check;
alter table public.requests
  add constraint requests_category_check
  check (category in (
    'Used Books',
    'Lab & Engineering Kits',
    'Campus Services',
    'Short-Term Rent',
    'Tech & Hostel',
    'Peer Tutoring',
    'Free Notes',
    'Digital Notes & Past Papers'
  ));

alter table public.requests
  drop constraint if exists requests_kind_category_check;
alter table public.requests
  add constraint requests_kind_category_check
  check (
    (request_kind = 'free_note' and category = 'Free Notes' and budget = 0)
    or (request_kind = 'paid' and category <> 'Free Notes')
  );

-- ----------------------------------------------------------------------------
-- 4. RESOURCES — 100% free community study resources (separate from listings)
-- ----------------------------------------------------------------------------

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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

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

create index if not exists resources_folder_idx
  on public.resources (university, department, semester, created_at desc);
create index if not exists resources_type_idx
  on public.resources (resource_type);
create index if not exists resources_course_idx
  on public.resources (course_name);
create index if not exists resources_uploader_idx
  on public.resources (uploaded_by);
create index if not exists resources_downloads_idx
  on public.resources (downloads_count desc);

-- ----------------------------------------------------------------------------
-- 5. TRIGGERS & FUNCTIONS
-- ----------------------------------------------------------------------------

-- 5a. Never let regular users edit their own contributor_points via REST.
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
    -- or award contributor points from the client.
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

-- 5b. +10 points for every uploaded resource (-10 if it is deleted).
--     30 points (3 live uploads) automatically earns the Top Contributor badge
--     in the app. SECURITY DEFINER so it can update profiles despite RLS.
create or replace function public.handle_resource_contributor_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles
    set contributor_points = contributor_points + 10
    where id = new.uploaded_by;
    return new;
  end if;

  if tg_op = 'DELETE' then
    update public.profiles
    set contributor_points = greatest(contributor_points - 10, 0)
    where id = old.uploaded_by;
    return old;
  end if;

  if tg_op = 'UPDATE' and new.uploaded_by is distinct from old.uploaded_by then
    update public.profiles
    set contributor_points = greatest(contributor_points - 10, 0)
    where id = old.uploaded_by;
    update public.profiles
    set contributor_points = contributor_points + 10
    where id = new.uploaded_by;
  end if;

  return new;
end;
$$;

-- 5c. Backfill points from the current resource count (idempotent).
update public.profiles p
set contributor_points = coalesce(
  (select count(*)::integer * 10 from public.resources r where r.uploaded_by = p.id),
  0
);

drop trigger if exists resources_set_updated_at on public.resources;
create trigger resources_set_updated_at
  before update on public.resources
  for each row
  execute function public.set_updated_at();

drop trigger if exists resources_contributor_points on public.resources;
create trigger resources_contributor_points
  after insert or update or delete on public.resources
  for each row
  execute function public.handle_resource_contributor_points();

-- 5d. Public download counter. Readers cannot UPDATE resources directly, so the
--     "Open / Download" button calls this SECURITY DEFINER RPC instead.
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
  returning downloads_count into v_count;

  return coalesce(v_count, 0);
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY — resources
-- ----------------------------------------------------------------------------

alter table public.resources enable row level security;

drop policy if exists "Resources are publicly readable" on public.resources;
create policy "Resources are publicly readable"
  on public.resources for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated students can share resources" on public.resources;
create policy "Authenticated students can share resources"
  on public.resources for insert
  to authenticated
  with check (
    uploaded_by = (select auth.uid())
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

-- Keep the "create own basic profile" fallback policy from handing out points.
-- Drop ANY pre-existing INSERT policy on profiles first so an older, less
-- strict policy name can never stay around and bypass the contributor_points
-- guard below.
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

-- ----------------------------------------------------------------------------
-- 7. PRIVILEGES
-- ----------------------------------------------------------------------------

revoke all on table public.resources from anon;
revoke all on table public.resources from public;
grant select on table public.resources to anon, authenticated;
grant insert, update, delete on table public.resources to authenticated;
grant all on table public.resources to service_role;

revoke all on function public.handle_resource_contributor_points() from public;
revoke all on function public.increment_resource_downloads(uuid) from public;
grant execute on function public.increment_resource_downloads(uuid)
  to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 8. STORAGE — public 'study-resources' bucket (PDF only, max 10 MB)
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('study-resources', 'study-resources', true, 10485760, array['application/pdf'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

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

commit;

-- Ask PostgREST to pick up the new table, columns and functions immediately.
notify pgrst, 'reload schema';
