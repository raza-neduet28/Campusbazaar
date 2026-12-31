-- ============================================================================
-- CampusBazaar — Upgrade 002: Admin approval before posts go live
--
-- Run this ONCE in: Supabase Dashboard → SQL Editor → New query → Run
-- Target: a project that already has supabase/schema.sql (and 001) applied.
-- Safe to re-run. Fresh installs can simply run the updated supabase/schema.sql.
--
-- What it does
--   1. Adds moderation_status / moderation_note / moderated_at / moderated_by
--      to listings, requests and resources. Existing rows are marked approved.
--   2. New posts from students start as 'pending' and are forced to stay
--      pending unless an admin approves them (BEFORE INSERT/UPDATE triggers).
--   3. Editing the public content of an approved post sends it back to
--      'pending'. Changing only status (sold / fulfilled) keeps it approved.
--   4. RLS hides pending/rejected posts from everyone except their owner and
--      admins.
--   5. Study Vault Contributor Karma is awarded only for approved resources.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. MODERATION COLUMNS
-- ----------------------------------------------------------------------------

alter table public.listings
  add column if not exists moderation_status text,
  add column if not exists moderation_note text,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid references public.profiles (id) on delete set null;

alter table public.requests
  add column if not exists moderation_status text,
  add column if not exists moderation_note text,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid references public.profiles (id) on delete set null;

alter table public.resources
  add column if not exists moderation_status text,
  add column if not exists moderation_note text,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid references public.profiles (id) on delete set null;

-- Everything that already exists was published before this feature existed.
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

create index if not exists listings_moderation_idx
  on public.listings (moderation_status, created_at desc);
create index if not exists requests_moderation_idx
  on public.requests (moderation_status, created_at desc);
create index if not exists resources_moderation_idx
  on public.resources (moderation_status, created_at desc);

-- ----------------------------------------------------------------------------
-- 2. MODERATION GUARD TRIGGER
--    Students can never set their own moderation fields. Student edits to the
--    public content of an approved/rejected post send it back to pending.
--    Admins (and the SQL editor / service role) bypass the guard.
-- ----------------------------------------------------------------------------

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

  -- Only content edits trigger a fresh review. A seller marking an approved
  -- listing sold (or a student marking a request fulfilled) keeps it approved.
  if v_content_changed then
    new.moderation_status := 'pending';
    new.moderation_note := null;
    new.moderated_at := null;
    new.moderated_by := null;
  end if;

  return new;
end;
$$;

drop trigger if exists listings_enforce_moderation on public.listings;
create trigger listings_enforce_moderation
  before insert or update on public.listings
  for each row
  execute function public.enforce_post_moderation();

drop trigger if exists requests_enforce_moderation on public.requests;
create trigger requests_enforce_moderation
  before insert or update on public.requests
  for each row
  execute function public.enforce_post_moderation();

drop trigger if exists resources_enforce_moderation on public.resources;
create trigger resources_enforce_moderation
  before insert or update on public.resources
  for each row
  execute function public.enforce_post_moderation();

-- ----------------------------------------------------------------------------
-- 3. CONTRIBUTOR KARMA — only approved Study Vault resources count
-- ----------------------------------------------------------------------------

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

-- Keep existing totals deterministic: 10 points per approved resource.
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
-- 4. RLS — approved posts are public; pending/rejected are owner + admin only
-- ----------------------------------------------------------------------------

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

drop policy if exists "Resources are publicly readable" on public.resources;
drop policy if exists "Approved resources are publicly readable" on public.resources;
drop policy if exists "Uploaders and admins can view pending resources" on public.resources;
-- Split into two policies: anon has no EXECUTE on is_admin(), so the public
-- policy never calls it, while signed-in uploaders/admins get a second OR branch.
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

-- ----------------------------------------------------------------------------
-- 5. PUBLIC DOWNLOAD COUNTER — only approved resources are counted
-- ----------------------------------------------------------------------------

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

commit;

-- Ask PostgREST to pick up the new columns and policies immediately.
notify pgrst, 'reload schema';
