/**
 * CampusBazaar — demo seed data for MongoDB.
 *
 * Demo dataset:
 *   - 9 demo students (all verified via .edu.pk email)
 *   - 10 listings (Marketplace + Peer Tutoring)
 *   - 6 Wanted Board requests (paid + free_note)
 *   - 8 free Study Vault resources (external links)
 *   - 10 reviews + recomputed rating stats / Contributor Karma
 *
 * Password for every seeded account: Campus123!
 * ⚠️  These are public demo credentials. Remove or change these accounts
 *     before using the project for a real launch.
 *
 * Usage: npm run seed   (from the server/ folder)
 */
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { closeDb, collections, connectDb } from '../db.js';

const DEMO_PASSWORD = 'Campus123!';

const uid = (n) => `11111111-1111-4111-8111-1111111111${String(n).padStart(2, '0')}`;
const lid = (n) => `22222222-2222-4222-8222-2222222222${String(n).padStart(2, '0')}`;
const rid = (n) => `33333333-3333-4333-8333-3333333333${String(n).padStart(2, '0')}`;
const rvid = (n) => `44444444-4444-4444-8444-4444444444${String(n).padStart(2, '0')}`;
const resid = (n) => `55555555-5555-4555-8555-5555555555${String(n).padStart(2, '0')}`;

const DEMO_USERS = [
  { n: 1, email: 'ayesha.siddiqui@neduet.edu.pk', full_name: 'Ayesha Siddiqui', university: 'NED', department: 'Computer & Information Systems Engineering', semester: '6th Semester', whatsapp: '+923001234501', joinedDays: 52 },
  { n: 2, email: 'hamza.tariq@neduet.edu.pk', full_name: 'Hamza Tariq', university: 'NED', department: 'Mechanical Engineering', semester: '4th Semester', whatsapp: '+923001234502', joinedDays: 47 },
  { n: 3, email: 'fatima.noor@uok.edu.pk', full_name: 'Fatima Noor', university: 'KU', department: 'Chemistry', semester: '4th Semester', whatsapp: '+923001234503', joinedDays: 39 },
  { n: 4, email: 'bilal.ahmed@uok.edu.pk', full_name: 'Bilal Ahmed', university: 'KU', department: 'Computer Science', semester: '5th Semester', whatsapp: '+923001234504', joinedDays: 44 },
  { n: 5, email: 'zainab.raza@ssuet.edu.pk', full_name: 'Zainab Raza', university: 'SSUET', department: 'Software Engineering', semester: '6th Semester', whatsapp: '+923001234505', joinedDays: 35 },
  { n: 6, email: 'usman.ali@ssuet.edu.pk', full_name: 'Usman Ali', university: 'SSUET', department: 'Electrical Engineering', semester: '3rd Semester', whatsapp: '+923001234506', joinedDays: 28 },
  { n: 7, email: 'maheen.khan@nu.edu.pk', full_name: 'Maheen Khan', university: 'FAST', department: 'Computer Science', semester: '4th Semester', whatsapp: '+923001234507', joinedDays: 41 },
  { n: 8, email: 'daniyal.sheikh@nu.edu.pk', full_name: 'Daniyal Sheikh', university: 'FAST', department: 'Computer Science', semester: '2nd Semester', whatsapp: '+923001234508', joinedDays: 24 },
  { n: 9, email: 'sara.iqbal@iba.edu.pk', full_name: 'Sara Iqbal', university: 'IBA', department: 'Accounting & Finance', semester: '5th Semester', whatsapp: '+923001234509', joinedDays: 31 },
];

const DEMO_LISTINGS = [
  {
    n: 1, user: 1, title: 'Engineering Mechanics: Statics by Hibbeler (14th Edition)',
    description: 'Original Hibbeler Engineering Mechanics: Statics (14th edition) in great condition — no missing pages, only light highlighting in chapters 1–4. Includes the physical textbook only. Meet at NED Canteen or the Main Library entrance.',
    category: 'Used Books', university: 'NED', price: 1400, subjects_taught: null, rate_type: null, mode: null, offers_free_demo: false, hoursAgo: 48,
  },
  {
    n: 2, user: 2, title: 'AutoCAD & SolidWorks Crash Course (4 Hands-on Sessions)',
    description: 'Four hands-on sessions covering AutoCAD 2D drafting and SolidWorks part modelling. Bring your own laptop with the software installed. We will build a complete drawing sheet and a 3D bracket assembly together. Try a free 15-minute demo before you book.',
    category: 'Peer Tutoring', university: 'NED', price: 4500, subjects_taught: 'AutoCAD, SolidWorks, Engineering Drawing', rate_type: 'crash_course', mode: 'on_campus', offers_free_demo: true, hoursAgo: 72,
  },
  {
    n: 3, user: 1, title: 'Drawing Board + Mini Drafter Kit (Complete Set)',
    description: 'Complete drawing board with a mini drafter, set square and carrying bag. Used for one semester only; the clip and protractor are intact. Ideal for first-year engineering drawing labs.',
    category: 'Lab & Engineering Kits', university: 'NED', price: 1800, subjects_taught: null, rate_type: null, mode: null, offers_free_demo: false, hoursAgo: 120,
  },
  {
    n: 4, user: 3, title: 'Lab Report Formatting & Graph Plotting Service (Origin / Excel)',
    description: 'Need clean, submission-ready lab reports? I format Chemistry and Physics lab reports, plot graphs in Origin or Excel with proper error bars, and typeset references. Turnaround is 24–48 hours — meet at KU or share your rough data on WhatsApp.',
    category: 'Campus Services', university: 'KU', price: 500, subjects_taught: null, rate_type: null, mode: null, offers_free_demo: false, hoursAgo: 24,
  },
  {
    n: 5, user: 4, title: 'Calculus II, Linear Algebra & Data Structures Peer Tutoring (KU / Online)',
    description: 'One-to-one Calculus II, Linear Algebra and Data Structures coaching for KU and other Karachi university students. We focus on past-paper questions, integration techniques, sequences and series, matrices and core DSA problems. Sessions can be at the KU Library or over Zoom. Try a free 15-minute demo first.',
    category: 'Peer Tutoring', university: 'KU', price: 1200, subjects_taught: 'Calculus II, Linear Algebra, Data Structures, Differential Equations', rate_type: 'per_hour', mode: 'both', offers_free_demo: true, hoursAgo: 6,
  },
  {
    n: 6, user: 4, title: 'Boys Hostel Bed Space — 5 Minutes from KU Gate',
    description: "Clean bed space in a furnished boys' hostel about a 5-minute walk from KU Gate. The room has two beds, study desks, ceiling fan, backup power, Wi-Fi and filtered water. Rs. 8,500 per month with a refundable Rs. 5,000 security deposit. Ideal for a six-month or summer sublet. Visit before confirming.",
    category: 'Short-Term Rent', university: 'KU', price: 8500, subjects_taught: null, rate_type: null, mode: null, offers_free_demo: false, hoursAgo: 96,
  },
  {
    n: 7, user: 5, title: 'FYP Documentation, UML Diagrams & IEEE Formatting Service',
    description: 'Final-year Software Engineering student at SSUET helping with SRS documents, UML use-case/class/sequence diagrams and IEEE-style report formatting. Every chapter is reviewed with you line by line, and sample chapters are shared before you commit.',
    category: 'Campus Services', university: 'SSUET', price: 1200, subjects_taught: null, rate_type: null, mode: null, offers_free_demo: false, hoursAgo: 48,
  },
  {
    n: 8, user: 6, title: 'Arduino Uno R3 Starter Kit with Sensors & Jumper Wires',
    description: 'Genuine Arduino Uno R3-compatible board with USB cable, breadboard, jumper wires, LEDs, resistors, buzzer, servo, ultrasonic sensor and a 16x2 LCD. Everything works and is neatly packed in a storage box. Perfect for Embedded Systems or Microprocessor lab projects.',
    category: 'Tech & Hostel', university: 'SSUET', price: 2900, subjects_taught: null, rate_type: null, mode: null, offers_free_demo: false, hoursAgo: 8,
  },
  {
    n: 9, user: 7, title: 'Discrete Mathematics by Kenneth Rosen (8th Edition, Paperback)',
    description: "Kenneth Rosen's Discrete Mathematics and Its Applications, 8th edition, international paperback. Clean copy with no torn pages; a few pencil notes in the logic and proofs chapters. Great for FAST's Discrete Structures course.",
    category: 'Used Books', university: 'FAST', price: 1600, subjects_taught: null, rate_type: null, mode: null, offers_free_demo: false, hoursAgo: 72,
  },
  {
    n: 10, user: 8, title: 'Programming Fundamentals (C++) Crash Course — Midterm Prep',
    description: 'Six-session online crash course for FAST Programming Fundamentals (C++). We cover control flow, functions, arrays, pointers, file handling and past midterm questions, with a timed mock quiz in the final session. Small group or one-to-one. Free 15-minute demo lesson available.',
    category: 'Peer Tutoring', university: 'FAST', price: 5000, subjects_taught: 'Programming Fundamentals, C++, OOP Basics', rate_type: 'crash_course', mode: 'online', offers_free_demo: true, hoursAgo: 12,
  },
];

const DEMO_REQUESTS = [
  {
    n: 1, user: 6, title: 'Need Calculus 2 tutor before midterms — SSUET / Online',
    description: 'Midterms are in two weeks and I am struggling with integration techniques, sequences and series. Looking for a patient tutor for two or three sessions a week. I can do evenings on SSUET campus or Zoom. Budget is flexible for a great tutor.',
    category: 'Peer Tutoring', university: 'SSUET', budget: 1500, request_kind: 'paid', subjects_taught: 'Calculus II', rate_type: 'per_hour', mode: 'both', hoursAgo: 5,
  },
  {
    n: 2, user: 2, title: 'Wanted: Engineering Drawing Kit (used is fine)',
    description: 'First-year Mechanical student at NED. Need a complete engineering drawing kit — drawing board, mini drafter and set squares. Slightly used is perfectly fine as long as the drafter clip works. Can pick up from campus.',
    category: 'Lab & Engineering Kits', university: 'NED', budget: 1500, request_kind: 'paid', subjects_taught: null, rate_type: null, mode: null, hoursAgo: 24,
  },
  {
    n: 3, user: 3, title: 'Looking for free Organic Chemistry II solved notes & past papers',
    description: 'Second-year Chemistry student looking for free, solved Organic Chemistry II notes and past papers — especially reaction mechanisms and spectroscopy questions. A clear PDF or readable photos of handwritten notes would be perfect. I will happily share my own notes in return.',
    category: 'Free Notes', university: 'KU', budget: 0, request_kind: 'free_note', subjects_taught: null, rate_type: null, mode: null, hoursAgo: 48,
  },
  {
    n: 4, user: 8, title: 'Need a Discrete Math tutor for midterm prep (online)',
    description: 'Preparing for the Discrete Structures midterm at FAST and need someone to explain propositional logic, proofs, sets, relations and graph basics with practice questions. Prefer two online sessions before the exam.',
    category: 'Peer Tutoring', university: 'FAST', budget: 1800, request_kind: 'paid', subjects_taught: 'Discrete Mathematics, Discrete Structures', rate_type: 'per_session', mode: 'online', hoursAgo: 72,
  },
  {
    n: 5, user: 9, title: 'Need Financial Accounting tutor for weekly quizzes — IBA',
    description: 'IBA student looking for a tutor for Principles of Accounting and Financial Accounting. Need help with journal entries, ledgers, trial balance and past quiz questions. Two sessions a week, on campus or online.',
    category: 'Peer Tutoring', university: 'IBA', budget: 2000, request_kind: 'paid', subjects_taught: 'Financial Accounting, Principles of Accounting', rate_type: 'per_hour', mode: 'both', hoursAgo: 7,
  },
  {
    n: 6, user: 6, title: 'Need SSUET Digital Logic Design past papers & lab manuals',
    description: 'Third-year Electrical Engineering student at SSUET looking for free Digital Logic Design past papers and lab manuals covering combinational circuits, flip-flops, counters and Verilog labs. Anyone willing to share a PDF or Drive link — thank you!',
    category: 'Free Notes', university: 'SSUET', budget: 0, request_kind: 'free_note', subjects_taught: null, rate_type: null, mode: null, hoursAgo: 4,
  },
];

const DEMO_RESOURCES = [
  {
    n: 1, uploader: 1, title: 'Calculus I — Complete Notes: Limits, Derivatives & Integrals',
    description: 'Clear, exam-focused notes covering limits, differentiation rules, integration techniques and worked examples. A solid companion for NED first-semester Calculus and analytical geometry.',
    university: 'NED', department: 'Computer Science', semester: 1, course_name: 'Calculus', resource_type: 'Note',
    file_or_link_url: 'https://tutorial.math.lamar.edu/classes/calci/calci.aspx', downloads_count: 128, hoursAgo: 216,
  },
  {
    n: 2, uploader: 1, title: 'Database Systems — ER Models, Normalization (1NF–BCNF) & SQL Cheat Sheet',
    description: 'Step-by-step ER modelling, normalization walkthroughs with examples, and a compact SQL joins and aggregates cheat sheet for midterms and finals.',
    university: 'NED', department: 'Computer Science', semester: 4, course_name: 'Database Systems', resource_type: 'Note',
    file_or_link_url: 'https://www.geeksforgeeks.org/normal-forms-in-dbms/', downloads_count: 64, hoursAgo: 144,
  },
  {
    n: 3, uploader: 4, title: 'Essence of Linear Algebra — Visual YouTube Playlist',
    description: 'Build real intuition for vectors, matrices, determinants, eigenvalues and linear transformations with this beautifully animated series. Watch it before your Linear Algebra quizzes.',
    university: 'KU', department: 'Computer Science', semester: 3, course_name: 'Linear Algebra', resource_type: 'YouTube Playlist',
    file_or_link_url: 'https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab', downloads_count: 104, hoursAgo: 192,
  },
  {
    n: 4, uploader: 4, title: 'Calculus II — Integration Techniques & Series Lecture Slides',
    description: 'Integration by parts, trigonometric substitution, partial fractions, improper integrals, sequences and series tests — with practice sets matched to the KU Calculus II outline.',
    university: 'KU', department: 'Computer Science', semester: 4, course_name: 'Calculus II', resource_type: 'Lecture Slides',
    file_or_link_url: 'https://tutorial.math.lamar.edu/classes/calcII/calcII.aspx', downloads_count: 71, hoursAgo: 72,
  },
  {
    n: 5, uploader: 4, title: 'Data Structures Lab Manual — C++ Implementations & Practice Programs',
    description: 'Hands-on C++ lab practice: arrays, linked lists, stacks, queues, trees, heaps, graphs and hashing. Work through the implementations before your DSA lab viva.',
    university: 'KU', department: 'Computer Science', semester: 5, course_name: 'Data Structures', resource_type: 'Lab Manual',
    file_or_link_url: 'https://github.com/TheAlgorithms/C-Plus-Plus', downloads_count: 77, hoursAgo: 48,
  },
  {
    n: 6, uploader: 2, title: 'Statics — Free Body Diagrams & Equilibrium Solved Notes',
    description: 'Worked statics problems on free-body diagrams, trusses, frames, friction and centroids. A great companion to Hibbeler Engineering Mechanics: Statics for NED Mechanical students.',
    university: 'NED', department: 'Mechanical Engineering', semester: 4, course_name: 'Engineering Mechanics (Statics)', resource_type: 'Note',
    file_or_link_url: 'https://openstax.org/books/university-physics-volume-1/pages/1-introduction', downloads_count: 52, hoursAgo: 144,
  },
  {
    n: 7, uploader: 8, title: 'C++ Programming Fundamentals — Free Video Playlist',
    description: 'Beginner-friendly video lessons covering variables, control flow, functions, arrays, pointers and file handling in C++. Pairs with FAST Programming Fundamentals.',
    university: 'FAST', department: 'Computer Science', semester: 2, course_name: 'Programming Fundamentals (C++)', resource_type: 'YouTube Playlist',
    file_or_link_url: 'https://www.youtube.com/results?search_query=c%2B%2B+programming+fundamentals+full+course', downloads_count: 58, hoursAgo: 24,
  },
  {
    n: 8, uploader: 5, title: 'Digital Logic Design — Solved Past Paper Walkthrough',
    description: 'Topic-by-topic walkthrough of SSUET Digital Logic Design past papers: number systems, Boolean algebra, K-maps, combinational circuits, flip-flops and counters.',
    university: 'SSUET', department: 'Electrical Engineering', semester: 3, course_name: 'Digital Logic Design', resource_type: 'Past Paper',
    file_or_link_url: 'https://www.geeksforgeeks.org/digital-logic-tutorial/', downloads_count: 43, hoursAgo: 120,
  },
];

const DEMO_REVIEWS = [
  { n: 1, reviewer: 2, reviewee: 1, rating: 5, comment: 'Bought the Hibbeler Statics book from Ayesha — exactly as described and a super smooth meetup at NED canteen.', hoursAgo: 24 },
  { n: 2, reviewer: 1, reviewee: 2, rating: 5, comment: "Took Hamza's AutoCAD crash course. Clear explanations, practical drawings and he shared templates afterwards. Highly recommended.", hoursAgo: 48 },
  { n: 3, reviewer: 7, reviewee: 2, rating: 4, comment: 'Hamza helped me with SolidWorks assemblies before a lab submission. Patient and always on time.', hoursAgo: 120 },
  { n: 4, reviewer: 5, reviewee: 4, rating: 5, comment: 'Bilal is a fantastic Calculus II tutor. He broke down integration by parts in a way I could actually remember.', hoursAgo: 72 },
  { n: 5, reviewer: 9, reviewee: 4, rating: 4, comment: 'Booked a Calculus revision session with Bilal before my supplementary exam. Clear notes and plenty of past-paper practice.', hoursAgo: 144 },
  { n: 6, reviewer: 6, reviewee: 5, rating: 5, comment: "Bought Zainab's Data Structures notes. Well organised, fully solved, and the numericals were especially useful.", hoursAgo: 96 },
  { n: 7, reviewer: 5, reviewee: 6, rating: 4, comment: 'Arduino kit from Usman was neatly packed and every sensor worked. Smooth exchange near SSUET.', hoursAgo: 168 },
  { n: 8, reviewer: 8, reviewee: 7, rating: 5, comment: "Rosen's Discrete Math book from Maheen was in great shape. She even threw in her handwritten chapter summaries.", hoursAgo: 48 },
  { n: 9, reviewer: 7, reviewee: 8, rating: 5, comment: "Daniyal's C++ crash course saved my PF midterm. The timed mock quiz felt exactly like the real paper.", hoursAgo: 96 },
  { n: 10, reviewer: 9, reviewee: 3, rating: 5, comment: "Fatima's Organic Chemistry notes are gold. Clear mechanisms and instant PDF delivery on WhatsApp.", hoursAgo: 120 },
];

export async function seedDatabase({ log = console.log } = {}) {
  const { profiles, listings, requests, resources, reviews } = collections();
  const now = Date.now();
  const daysAgo = (days) => new Date(now - days * 24 * 60 * 60 * 1000);
  const hoursAgo = (hours) => new Date(now - hours * 60 * 60 * 1000);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  for (const user of DEMO_USERS) {
    const id = uid(user.n);
    const joined = daysAgo(user.joinedDays);
    await profiles.replaceOne(
      { _id: id },
      {
        _id: id,
        email: user.email,
        password_hash: passwordHash,
        full_name: user.full_name,
        university: user.university,
        department: user.department,
        semester: user.semester,
        whatsapp: user.whatsapp,
        onboarding_completed: true,
        is_verified: true,
        verification_status: 'approved',
        verification_method: 'edu_email',
        id_card_path: null,
        verification_rejection_reason: null,
        verified_at: joined,
        is_admin: false,
        rating_average: 0,
        rating_count: 0,
        contributor_points: 0,
        session_version: 0,
        created_at: joined,
        updated_at: daysAgo(1),
      },
      { upsert: true },
    );
  }

  for (const listing of DEMO_LISTINGS) {
    const id = lid(listing.n);
    const created = hoursAgo(listing.hoursAgo);
    await listings.replaceOne(
      { _id: id },
      {
        _id: id,
        user_id: uid(listing.user),
        title: listing.title,
        description: listing.description,
        category: listing.category,
        university: listing.university,
        price: listing.price,
        image_url: null,
        image_path: null,
        subjects_taught: listing.subjects_taught,
        rate_type: listing.rate_type,
        mode: listing.mode,
        offers_free_demo: listing.offers_free_demo,
        status: 'active',
        created_at: created,
        updated_at: created,
      },
      { upsert: true },
    );
  }

  for (const request of DEMO_REQUESTS) {
    const id = rid(request.n);
    const created = hoursAgo(request.hoursAgo);
    await requests.replaceOne(
      { _id: id },
      {
        _id: id,
        user_id: uid(request.user),
        title: request.title,
        description: request.description,
        category: request.category,
        university: request.university,
        budget: request.budget,
        request_kind: request.request_kind,
        image_url: null,
        image_path: null,
        subjects_taught: request.subjects_taught,
        rate_type: request.rate_type,
        mode: request.mode,
        status: 'open',
        created_at: created,
        updated_at: created,
      },
      { upsert: true },
    );
  }

  for (const resource of DEMO_RESOURCES) {
    const id = resid(resource.n);
    const created = hoursAgo(resource.hoursAgo);
    await resources.replaceOne(
      { _id: id },
      {
        _id: id,
        title: resource.title,
        description: resource.description,
        university: resource.university,
        department: resource.department,
        semester: resource.semester,
        course_name: resource.course_name,
        resource_type: resource.resource_type,
        file_or_link_url: resource.file_or_link_url,
        is_external_link: true,
        file_path: null,
        downloads_count: resource.downloads_count,
        uploaded_by: uid(resource.uploader),
        created_at: created,
        updated_at: created,
      },
      { upsert: true },
    );
  }

  for (const review of DEMO_REVIEWS) {
    const id = rvid(review.n);
    const created = hoursAgo(review.hoursAgo);
    await reviews.replaceOne(
      { _id: id },
      {
        _id: id,
        reviewer_id: uid(review.reviewer),
        reviewee_id: uid(review.reviewee),
        rating: review.rating,
        comment: review.comment,
        created_at: created,
        updated_at: created,
      },
      { upsert: true },
    );
  }

  // Deterministic Contributor Karma: 10 points per live upload.
  for (const user of DEMO_USERS) {
    const id = uid(user.n);
    const count = await resources.countDocuments({ uploaded_by: id });
    await profiles.updateOne({ _id: id }, { $set: { contributor_points: count * 10 } });
  }

  // Deterministic rating stats from the seeded reviews.
  for (const user of DEMO_USERS) {
    const id = uid(user.n);
    const [stats] = await reviews
      .aggregate([
        { $match: { reviewee_id: id } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      .toArray();
    await profiles.updateOne(
      { _id: id },
      {
        $set: {
          rating_average: stats ? Math.round(Number(stats.avg) * 100) / 100 : 0,
          rating_count: stats ? Number(stats.count) : 0,
        },
      },
    );
  }

  const summary = {
    profiles: DEMO_USERS.length,
    listings: DEMO_LISTINGS.length,
    requests: DEMO_REQUESTS.length,
    resources: DEMO_RESOURCES.length,
    reviews: DEMO_REVIEWS.length,
  };
  log(
    `Seeded CampusBazaar demo data: ${summary.profiles} students, ${summary.listings} listings, ${summary.requests} requests, ${summary.resources} resources, ${summary.reviews} reviews.`,
  );
  log(`Demo login: ayesha.siddiqui@neduet.edu.pk / ${DEMO_PASSWORD} (all 9 seeded accounts use this password)`);
  return summary;
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  try {
    if (!config.mongodbUri) {
      throw new Error(
        'MONGODB_URI is not set. Copy server/.env.example to server/.env and add your MongoDB Atlas connection string.',
      );
    }
    await connectDb(config.mongodbUri, config.mongodbDb);
    await seedDatabase();
    await closeDb();
  } catch (error) {
    console.error('Seeding failed:', error?.message || error);
    await closeDb().catch(() => {});
    process.exit(1);
  }
}
