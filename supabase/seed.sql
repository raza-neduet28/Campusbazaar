-- ============================================================================
-- CampusBazaar — demo seed data
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
--
-- Demo students (all verified via .edu.pk email):
--   Password for every seeded account: Campus123!
--   ayesha.siddiqui@neduet.edu.pk   Ayesha Siddiqui / NED
--   hamza.tariq@neduet.edu.pk       Hamza Tariq / NED
--   fatima.noor@uok.edu.pk          Fatima Noor / KU
--   bilal.ahmed@uok.edu.pk          Bilal Ahmed / KU
--   zainab.raza@ssuet.edu.pk        Zainab Raza / SSUET
--   usman.ali@ssuet.edu.pk          Usman Ali / SSUET
--   maheen.khan@nu.edu.pk           Maheen Khan / FAST
--   daniyal.sheikh@nu.edu.pk        Daniyal Sheikh / FAST
--   sara.iqbal@iba.edu.pk           Sara Iqbal / IBA
--
-- ⚠️  These are public demo credentials. Remove or change these accounts
--     before using the project for a real launch.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. DEMO USERS (auth.users + auth.identities + public.profiles)
-- ----------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select *
    from (
      values
        ('11111111-1111-4111-8111-111111111101'::uuid, 'ayesha.siddiqui@neduet.edu.pk', 'Ayesha Siddiqui', 'NED', 'Computer & Information Systems Engineering', '6th Semester', '+923001234501', 52),
        ('11111111-1111-4111-8111-111111111102'::uuid, 'hamza.tariq@neduet.edu.pk', 'Hamza Tariq', 'NED', 'Mechanical Engineering', '4th Semester', '+923001234502', 47),
        ('11111111-1111-4111-8111-111111111103'::uuid, 'fatima.noor@uok.edu.pk', 'Fatima Noor', 'KU', 'Chemistry', '4th Semester', '+923001234503', 39),
        ('11111111-1111-4111-8111-111111111104'::uuid, 'bilal.ahmed@uok.edu.pk', 'Bilal Ahmed', 'KU', 'Computer Science', '5th Semester', '+923001234504', 44),
        ('11111111-1111-4111-8111-111111111105'::uuid, 'zainab.raza@ssuet.edu.pk', 'Zainab Raza', 'SSUET', 'Software Engineering', '6th Semester', '+923001234505', 35),
        ('11111111-1111-4111-8111-111111111106'::uuid, 'usman.ali@ssuet.edu.pk', 'Usman Ali', 'SSUET', 'Electrical Engineering', '3rd Semester', '+923001234506', 28),
        ('11111111-1111-4111-8111-111111111107'::uuid, 'maheen.khan@nu.edu.pk', 'Maheen Khan', 'FAST', 'Computer Science', '4th Semester', '+923001234507', 41),
        ('11111111-1111-4111-8111-111111111108'::uuid, 'daniyal.sheikh@nu.edu.pk', 'Daniyal Sheikh', 'FAST', 'Computer Science', '2nd Semester', '+923001234508', 24),
        ('11111111-1111-4111-8111-111111111109'::uuid, 'sara.iqbal@iba.edu.pk', 'Sara Iqbal', 'IBA', 'Accounting & Finance', '5th Semester', '+923001234509', 31)
    ) as t(id, email, full_name, university, department, semester, whatsapp, joined_days)
  loop
    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    values (
      '00000000-0000-0000-0000-000000000000'::uuid,
      r.id,
      'authenticated',
      'authenticated',
      r.email,
      extensions.crypt('Campus123!', extensions.gen_salt('bf')),
      now() - make_interval(days => r.joined_days),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', r.full_name, 'email_verified', true),
      now() - make_interval(days => r.joined_days),
      now() - make_interval(days => r.joined_days),
      '',
      '',
      '',
      ''
    )
    on conflict (id) do nothing;

    if not exists (
      select 1 from auth.identities i where i.user_id = r.id and i.provider = 'email'
    ) then
      insert into auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        provider_id,
        last_sign_in_at,
        created_at,
        updated_at
      )
      values (
        gen_random_uuid(),
        r.id,
        jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true),
        'email',
        r.id::text,
        now() - interval '1 day',
        now() - make_interval(days => r.joined_days),
        now() - interval '1 day'
      );
    end if;

    -- The auth trigger already creates the profile row; this upsert fills in the
    -- academic details and makes re-running this seed file deterministic.
    insert into public.profiles (
      id,
      email,
      full_name,
      university,
      department,
      semester,
      whatsapp,
      onboarding_completed,
      is_verified,
      verification_status,
      verification_method,
      verified_at,
      created_at,
      updated_at
    )
    values (
      r.id,
      r.email,
      r.full_name,
      r.university,
      r.department,
      r.semester,
      r.whatsapp,
      true,
      true,
      'approved',
      'edu_email',
      now() - make_interval(days => r.joined_days),
      now() - make_interval(days => r.joined_days),
      now() - interval '1 day'
    )
    on conflict (id) do update
    set
      email = excluded.email,
      full_name = excluded.full_name,
      university = excluded.university,
      department = excluded.department,
      semester = excluded.semester,
      whatsapp = excluded.whatsapp,
      onboarding_completed = true,
      is_verified = true,
      verification_status = 'approved',
      verification_method = 'edu_email',
      verified_at = coalesce(public.profiles.verified_at, excluded.verified_at),
      updated_at = now();
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. TEN SAMPLE LISTINGS
--    Paid Marketplace (Used Books, Lab & Engineering Kits, Tech & Hostel,
--    Short-Term Rent, Campus Services) + paid Peer Tutoring for /tutors.
-- ----------------------------------------------------------------------------
insert into public.listings (
  id, user_id, title, description, image_url, category, university, price,
  subjects_taught, rate_type, mode, offers_free_demo, status, moderation_status,
  created_at, updated_at
)
values
  (
    '22222222-2222-4222-8222-222222222201'::uuid,
    '11111111-1111-4111-8111-111111111101'::uuid,
    'Engineering Mechanics: Statics by Hibbeler (14th Edition)',
    'Original Hibbeler Engineering Mechanics: Statics (14th edition) in great condition — no missing pages, only light highlighting in chapters 1–4. Includes the physical textbook only. Meet at NED Canteen or the Main Library entrance.',
    '/demo/hibbeler-statics.webp',
    'Used Books', 'NED', 1400,
    null, null, null, false, 'active', 'approved', now() - interval '2 days', now() - interval '2 days'
  ),
  (
    '22222222-2222-4222-8222-222222222202'::uuid,
    '11111111-1111-4111-8111-111111111102'::uuid,
    'AutoCAD & SolidWorks Crash Course (4 Hands-on Sessions)',
    'Four hands-on sessions covering AutoCAD 2D drafting and SolidWorks part modelling. Bring your own laptop with the software installed. We will build a complete drawing sheet and a 3D bracket assembly together. Try a free 15-minute demo before you book.',
    null,
    'Peer Tutoring', 'NED', 4500,
    'AutoCAD, SolidWorks, Engineering Drawing', 'crash_course', 'on_campus', true, 'active', 'approved', now() - interval '3 days', now() - interval '3 days'
  ),
  (
    '22222222-2222-4222-8222-222222222203'::uuid,
    '11111111-1111-4111-8111-111111111101'::uuid,
    'Drawing Board + Mini Drafter Kit (Complete Set)',
    'Complete drawing board with a mini drafter, set square and carrying bag. Used for one semester only; the clip and protractor are intact. Ideal for first-year engineering drawing labs.',
    '/demo/drawing-board-kit.webp',
    'Lab & Engineering Kits', 'NED', 1800,
    null, null, null, false, 'active', 'approved', now() - interval '5 days', now() - interval '5 days'
  ),
  (
    '22222222-2222-4222-8222-222222222204'::uuid,
    '11111111-1111-4111-8111-111111111103'::uuid,
    'Lab Report Formatting & Graph Plotting Service (Origin / Excel)',
    'Need clean, submission-ready lab reports? I format Chemistry and Physics lab reports, plot graphs in Origin or Excel with proper error bars, and typeset references. Turnaround is 24–48 hours — meet at KU or share your rough data on WhatsApp.',
    '/demo/lab-report-service.webp',
    'Campus Services', 'KU', 500,
    null, null, null, false, 'active', 'approved', now() - interval '1 day', now() - interval '1 day'
  ),
  (
    '22222222-2222-4222-8222-222222222205'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    'Calculus II, Linear Algebra & Data Structures Peer Tutoring (KU / Online)',
    'One-to-one Calculus II, Linear Algebra and Data Structures coaching for KU and other Karachi university students. We focus on past-paper questions, integration techniques, sequences and series, matrices and core DSA problems. Sessions can be at the KU Library or over Zoom. Try a free 15-minute demo first.',
    null,
    'Peer Tutoring', 'KU', 1200,
    'Calculus II, Linear Algebra, Data Structures, Differential Equations', 'per_hour', 'both', true, 'active', 'approved', now() - interval '6 hours', now() - interval '6 hours'
  ),
  (
    '22222222-2222-4222-8222-222222222206'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    'Boys Hostel Bed Space — 5 Minutes from KU Gate',
    'Clean bed space in a furnished boys'' hostel about a 5-minute walk from KU Gate. The room has two beds, study desks, ceiling fan, backup power, Wi-Fi and filtered water. Rs. 8,500 per month with a refundable Rs. 5,000 security deposit. Ideal for a six-month or summer sublet. Visit before confirming.',
    '/demo/hostel-bed-space.webp',
    'Short-Term Rent', 'KU', 8500,
    null, null, null, false, 'active', 'approved', now() - interval '4 days', now() - interval '4 days'
  ),
  (
    '22222222-2222-4222-8222-222222222207'::uuid,
    '11111111-1111-4111-8111-111111111105'::uuid,
    'FYP Documentation, UML Diagrams & IEEE Formatting Service',
    'Final-year Software Engineering student at SSUET helping with SRS documents, UML use-case/class/sequence diagrams and IEEE-style report formatting. Every chapter is reviewed with you line by line, and sample chapters are shared before you commit.',
    '/demo/fyp-documentation-service.webp',
    'Campus Services', 'SSUET', 1200,
    null, null, null, false, 'active', 'approved', now() - interval '2 days', now() - interval '2 days'
  ),
  (
    '22222222-2222-4222-8222-222222222208'::uuid,
    '11111111-1111-4111-8111-111111111106'::uuid,
    'Arduino Uno R3 Starter Kit with Sensors & Jumper Wires',
    'Genuine Arduino Uno R3-compatible board with USB cable, breadboard, jumper wires, LEDs, resistors, buzzer, servo, ultrasonic sensor and a 16x2 LCD. Everything works and is neatly packed in a storage box. Perfect for Embedded Systems or Microprocessor lab projects.',
    '/demo/arduino-starter-kit.webp',
    'Tech & Hostel', 'SSUET', 2900,
    null, null, null, false, 'active', 'approved', now() - interval '8 hours', now() - interval '8 hours'
  ),
  (
    '22222222-2222-4222-8222-222222222209'::uuid,
    '11111111-1111-4111-8111-111111111107'::uuid,
    'Discrete Mathematics by Kenneth Rosen (8th Edition, Paperback)',
    'Kenneth Rosen''s Discrete Mathematics and Its Applications, 8th edition, international paperback. Clean copy with no torn pages; a few pencil notes in the logic and proofs chapters. Great for FAST''s Discrete Structures course.',
    '/demo/rosen-discrete-math.webp',
    'Used Books', 'FAST', 1600,
    null, null, null, false, 'active', 'approved', now() - interval '3 days', now() - interval '3 days'
  ),
  (
    '22222222-2222-4222-8222-222222222210'::uuid,
    '11111111-1111-4111-8111-111111111108'::uuid,
    'Programming Fundamentals (C++) Crash Course — Midterm Prep',
    'Six-session online crash course for FAST Programming Fundamentals (C++). We cover control flow, functions, arrays, pointers, file handling and past midterm questions, with a timed mock quiz in the final session. Small group or one-to-one. Free 15-minute demo lesson available.',
    null,
    'Peer Tutoring', 'FAST', 5000,
    'Programming Fundamentals, C++, OOP Basics', 'crash_course', 'online', true, 'active', 'approved', now() - interval '12 hours', now() - interval '12 hours'
  )
on conflict (id) do update
set
  user_id = excluded.user_id,
  title = excluded.title,
  description = excluded.description,
  image_url = excluded.image_url,
  category = excluded.category,
  university = excluded.university,
  price = excluded.price,
  subjects_taught = excluded.subjects_taught,
  rate_type = excluded.rate_type,
  mode = excluded.mode,
  offers_free_demo = excluded.offers_free_demo,
  status = excluded.status,
  moderation_status = excluded.moderation_status,
  created_at = excluded.created_at,
  updated_at = now();

-- ----------------------------------------------------------------------------
-- 3. SIX SAMPLE "WANTED" REQUESTS
--    Paid item/tutor requests + two Free Note Requests (request_kind = 'free_note')
-- ----------------------------------------------------------------------------
insert into public.requests (
  id, user_id, title, description, category, university, budget, request_kind,
  subjects_taught, rate_type, mode, status, moderation_status, created_at, updated_at
)
values
  (
    '33333333-3333-4333-8333-333333333301'::uuid,
    '11111111-1111-4111-8111-111111111106'::uuid,
    'Need Calculus 2 tutor before midterms — SSUET / Online',
    'Midterms are in two weeks and I am struggling with integration techniques, sequences and series. Looking for a patient tutor for two or three sessions a week. I can do evenings on SSUET campus or Zoom. Budget is flexible for a great tutor.',
    'Peer Tutoring', 'SSUET', 1500, 'paid',
    'Calculus II', 'per_hour', 'both', 'open', 'approved', now() - interval '5 hours', now() - interval '5 hours'
  ),
  (
    '33333333-3333-4333-8333-333333333302'::uuid,
    '11111111-1111-4111-8111-111111111102'::uuid,
    'Wanted: Engineering Drawing Kit (used is fine)',
    'First-year Mechanical student at NED. Need a complete engineering drawing kit — drawing board, mini drafter and set squares. Slightly used is perfectly fine as long as the drafter clip works. Can pick up from campus.',
    'Lab & Engineering Kits', 'NED', 1500, 'paid',
    null, null, null, 'open', 'approved', now() - interval '1 day', now() - interval '1 day'
  ),
  (
    '33333333-3333-4333-8333-333333333303'::uuid,
    '11111111-1111-4111-8111-111111111103'::uuid,
    'Looking for free Organic Chemistry II solved notes & past papers',
    'Second-year Chemistry student looking for free, solved Organic Chemistry II notes and past papers — especially reaction mechanisms and spectroscopy questions. A clear PDF or readable photos of handwritten notes would be perfect. I will happily share my own notes in return.',
    'Free Notes', 'KU', 0, 'free_note',
    null, null, null, 'open', 'approved', now() - interval '2 days', now() - interval '2 days'
  ),
  (
    '33333333-3333-4333-8333-333333333304'::uuid,
    '11111111-1111-4111-8111-111111111108'::uuid,
    'Need a Discrete Math tutor for midterm prep (online)',
    'Preparing for the Discrete Structures midterm at FAST and need someone to explain propositional logic, proofs, sets, relations and graph basics with practice questions. Prefer two online sessions before the exam.',
    'Peer Tutoring', 'FAST', 1800, 'paid',
    'Discrete Mathematics, Discrete Structures', 'per_session', 'online', 'open', 'approved', now() - interval '3 days', now() - interval '3 days'
  ),
  (
    '33333333-3333-4333-8333-333333333305'::uuid,
    '11111111-1111-4111-8111-111111111109'::uuid,
    'Need Financial Accounting tutor for weekly quizzes — IBA',
    'IBA student looking for a tutor for Principles of Accounting and Financial Accounting. Need help with journal entries, ledgers, trial balance and past quiz questions. Two sessions a week, on campus or online.',
    'Peer Tutoring', 'IBA', 2000, 'paid',
    'Financial Accounting, Principles of Accounting', 'per_hour', 'both', 'open', 'approved', now() - interval '7 hours', now() - interval '7 hours'
  ),
  (
    '33333333-3333-4333-8333-333333333306'::uuid,
    '11111111-1111-4111-8111-111111111106'::uuid,
    'Need SSUET Digital Logic Design past papers & lab manuals',
    'Third-year Electrical Engineering student at SSUET looking for free Digital Logic Design past papers and lab manuals covering combinational circuits, flip-flops, counters and Verilog labs. Anyone willing to share a PDF or Drive link — thank you!',
    'Free Notes', 'SSUET', 0, 'free_note',
    null, null, null, 'open', 'approved', now() - interval '4 hours', now() - interval '4 hours'
  )
on conflict (id) do update
set
  user_id = excluded.user_id,
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  university = excluded.university,
  budget = excluded.budget,
  request_kind = excluded.request_kind,
  subjects_taught = excluded.subjects_taught,
  rate_type = excluded.rate_type,
  mode = excluded.mode,
  status = excluded.status,
  moderation_status = excluded.moderation_status,
  created_at = excluded.created_at,
  updated_at = now();

-- ----------------------------------------------------------------------------
-- 4. EIGHT FREE STUDY VAULT RESOURCES
--    All external links in this demo point at real, public study material.
--    Seed users with active Peer Tutoring listings (Hamza, Bilal, Daniyal)
--    upload resources so the Free-to-Paid tutor bridge works immediately.
--    Bilal has 3 uploads (30 points) → Top Contributor badge in the demo.
-- ----------------------------------------------------------------------------
insert into public.resources (
  id, uploaded_by, title, description, university, department, semester,
  course_name, resource_type, file_or_link_url, is_external_link,
  downloads_count, moderation_status, created_at, updated_at
)
values
  (
    '55555555-5555-4555-8555-555555555501'::uuid,
    '11111111-1111-4111-8111-111111111101'::uuid,
    'Calculus I — Complete Notes: Limits, Derivatives & Integrals',
    'Clear, exam-focused notes covering limits, differentiation rules, integration techniques and worked examples. A solid companion for NED first-semester Calculus and analytical geometry.',
    'NED', 'Computer Science', 1, 'Calculus', 'Note',
    'https://tutorial.math.lamar.edu/classes/calci/calci.aspx', true,
    128, 'approved', now() - interval '9 days', now() - interval '9 days'
  ),
  (
    '55555555-5555-4555-8555-555555555502'::uuid,
    '11111111-1111-4111-8111-111111111101'::uuid,
    'Database Systems — ER Models, Normalization (1NF–BCNF) & SQL Cheat Sheet',
    'Step-by-step ER modelling, normalization walkthroughs with examples, and a compact SQL joins and aggregates cheat sheet for midterms and finals.',
    'NED', 'Computer Science', 4, 'Database Systems', 'Note',
    'https://www.geeksforgeeks.org/normal-forms-in-dbms/', true,
    64, 'approved', now() - interval '6 days', now() - interval '6 days'
  ),
  (
    '55555555-5555-4555-8555-555555555503'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    'Essence of Linear Algebra — Visual YouTube Playlist',
    'Build real intuition for vectors, matrices, determinants, eigenvalues and linear transformations with this beautifully animated series. Watch it before your Linear Algebra quizzes.',
    'KU', 'Computer Science', 3, 'Linear Algebra', 'YouTube Playlist',
    'https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab', true,
    104, 'approved', now() - interval '8 days', now() - interval '8 days'
  ),
  (
    '55555555-5555-4555-8555-555555555504'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    'Calculus II — Integration Techniques & Series Lecture Slides',
    'Integration by parts, trigonometric substitution, partial fractions, improper integrals, sequences and series tests — with practice sets matched to the KU Calculus II outline.',
    'KU', 'Computer Science', 4, 'Calculus II', 'Lecture Slides',
    'https://tutorial.math.lamar.edu/classes/calcII/calcII.aspx', true,
    71, 'approved', now() - interval '3 days', now() - interval '3 days'
  ),
  (
    '55555555-5555-4555-8555-555555555505'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    'Data Structures Lab Manual — C++ Implementations & Practice Programs',
    'Hands-on C++ lab practice: arrays, linked lists, stacks, queues, trees, heaps, graphs and hashing. Work through the implementations before your DSA lab viva.',
    'KU', 'Computer Science', 5, 'Data Structures', 'Lab Manual',
    'https://github.com/TheAlgorithms/C-Plus-Plus', true,
    77, 'approved', now() - interval '2 days', now() - interval '2 days'
  ),
  (
    '55555555-5555-4555-8555-555555555506'::uuid,
    '11111111-1111-4111-8111-111111111102'::uuid,
    'Statics — Free Body Diagrams & Equilibrium Solved Notes',
    'Worked statics problems on free-body diagrams, trusses, frames, friction and centroids. A great companion to Hibbeler Engineering Mechanics: Statics for NED Mechanical students.',
    'NED', 'Mechanical Engineering', 4, 'Engineering Mechanics (Statics)', 'Note',
    'https://openstax.org/books/university-physics-volume-1/pages/1-introduction', true,
    52, 'approved', now() - interval '6 days', now() - interval '6 days'
  ),
  (
    '55555555-5555-4555-8555-555555555507'::uuid,
    '11111111-1111-4111-8111-111111111108'::uuid,
    'C++ Programming Fundamentals — Free Video Playlist',
    'Beginner-friendly video lessons covering variables, control flow, functions, arrays, pointers and file handling in C++. Pairs with FAST Programming Fundamentals.',
    'FAST', 'Computer Science', 2, 'Programming Fundamentals (C++)', 'YouTube Playlist',
    'https://www.youtube.com/results?search_query=c%2B%2B+programming+fundamentals+full+course', true,
    58, 'approved', now() - interval '1 day', now() - interval '1 day'
  ),
  (
    '55555555-5555-4555-8555-555555555508'::uuid,
    '11111111-1111-4111-8111-111111111105'::uuid,
    'Digital Logic Design — Solved Past Paper Walkthrough',
    'Topic-by-topic walkthrough of SSUET Digital Logic Design past papers: number systems, Boolean algebra, K-maps, combinational circuits, flip-flops and counters.',
    'SSUET', 'Electrical Engineering', 3, 'Digital Logic Design', 'Past Paper',
    'https://www.geeksforgeeks.org/digital-logic-tutorial/', true,
    43, 'approved', now() - interval '5 days', now() - interval '5 days'
  )
on conflict (id) do update
set
  uploaded_by = excluded.uploaded_by,
  title = excluded.title,
  description = excluded.description,
  university = excluded.university,
  department = excluded.department,
  semester = excluded.semester,
  course_name = excluded.course_name,
  resource_type = excluded.resource_type,
  file_or_link_url = excluded.file_or_link_url,
  is_external_link = excluded.is_external_link,
  moderation_status = excluded.moderation_status,
  updated_at = now();

-- Keep contributor points deterministic after seeding (10 points per resource).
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
-- 5. REVIEWS (so rating averages look alive immediately; trigger updates stats)
-- ----------------------------------------------------------------------------
insert into public.reviews (id, reviewer_id, reviewee_id, rating, comment, created_at, updated_at)
values
  (
    '44444444-4444-4444-8444-444444444401'::uuid,
    '11111111-1111-4111-8111-111111111102'::uuid,
    '11111111-1111-4111-8111-111111111101'::uuid,
    5,
    'Bought the Hibbeler Statics book from Ayesha — exactly as described and a super smooth meetup at NED canteen.',
    now() - interval '1 day', now() - interval '1 day'
  ),
  (
    '44444444-4444-4444-8444-444444444402'::uuid,
    '11111111-1111-4111-8111-111111111101'::uuid,
    '11111111-1111-4111-8111-111111111102'::uuid,
    5,
    'Took Hamza''s AutoCAD crash course. Clear explanations, practical drawings and he shared templates afterwards. Highly recommended.',
    now() - interval '2 days', now() - interval '2 days'
  ),
  (
    '44444444-4444-4444-8444-444444444403'::uuid,
    '11111111-1111-4111-8111-111111111107'::uuid,
    '11111111-1111-4111-8111-111111111102'::uuid,
    4,
    'Hamza helped me with SolidWorks assemblies before a lab submission. Patient and always on time.',
    now() - interval '5 days', now() - interval '5 days'
  ),
  (
    '44444444-4444-4444-8444-444444444404'::uuid,
    '11111111-1111-4111-8111-111111111105'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    5,
    'Bilal is a fantastic Calculus II tutor. He broke down integration by parts in a way I could actually remember.',
    now() - interval '3 days', now() - interval '3 days'
  ),
  (
    '44444444-4444-4444-8444-444444444405'::uuid,
    '11111111-1111-4111-8111-111111111109'::uuid,
    '11111111-1111-4111-8111-111111111104'::uuid,
    4,
    'Booked a Calculus revision session with Bilal before my supplementary exam. Clear notes and plenty of past-paper practice.',
    now() - interval '6 days', now() - interval '6 days'
  ),
  (
    '44444444-4444-4444-8444-444444444406'::uuid,
    '11111111-1111-4111-8111-111111111106'::uuid,
    '11111111-1111-4111-8111-111111111105'::uuid,
    5,
    'Bought Zainab''s Data Structures notes. Well organised, fully solved, and the numericals were especially useful.',
    now() - interval '4 days', now() - interval '4 days'
  ),
  (
    '44444444-4444-4444-8444-444444444407'::uuid,
    '11111111-1111-4111-8111-111111111105'::uuid,
    '11111111-1111-4111-8111-111111111106'::uuid,
    4,
    'Arduino kit from Usman was neatly packed and every sensor worked. Smooth exchange near SSUET.',
    now() - interval '7 days', now() - interval '7 days'
  ),
  (
    '44444444-4444-4444-8444-444444444408'::uuid,
    '11111111-1111-4111-8111-111111111108'::uuid,
    '11111111-1111-4111-8111-111111111107'::uuid,
    5,
    'Rosen''s Discrete Math book from Maheen was in great shape. She even threw in her handwritten chapter summaries.',
    now() - interval '2 days', now() - interval '2 days'
  ),
  (
    '44444444-4444-4444-8444-444444444409'::uuid,
    '11111111-1111-4111-8111-111111111107'::uuid,
    '11111111-1111-4111-8111-111111111108'::uuid,
    5,
    'Daniyal''s C++ crash course saved my PF midterm. The timed mock quiz felt exactly like the real paper.',
    now() - interval '4 days', now() - interval '4 days'
  ),
  (
    '44444444-4444-4444-8444-444444444410'::uuid,
    '11111111-1111-4111-8111-111111111109'::uuid,
    '11111111-1111-4111-8111-111111111103'::uuid,
    5,
    'Fatima''s Organic Chemistry notes are gold. Clear mechanisms and instant PDF delivery on WhatsApp.',
    now() - interval '5 days', now() - interval '5 days'
  )
on conflict (reviewer_id, reviewee_id) do update
set
  rating = excluded.rating,
  comment = excluded.comment,
  updated_at = now();

commit;

-- Refresh PostgREST's schema cache after seeding.
notify pgrst, 'reload schema';
