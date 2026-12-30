import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import request from 'supertest';
import { startTestServer, uploadDir } from './helpers.js';

let ctx;
let app;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const PDF = Buffer.from('%PDF-1.4\n% CampusBazaar test file\n%%EOF\n');

let counter = 0;
function uniqueEmail(prefix = 'student') {
  counter += 1;
  return `${prefix}.${Date.now()}.${counter}@example.com`;
}

async function signup(overrides = {}) {
  const email = overrides.email || uniqueEmail();
  const res = await request(app)
    .post('/api/auth/signup')
    .send({
      email,
      password: overrides.password || 'TestPass123!',
      full_name: overrides.full_name || 'Test Student',
    });
  assert.equal(res.status, 201, `signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { email, password: overrides.password || 'TestPass123!', ...res.body };
}

async function completeOnboarding(token, patch = {}) {
  const res = await request(app)
    .patch('/api/profiles/me')
    .set('Authorization', `Bearer ${token}`)
    .send({
      full_name: 'Onboarded Student',
      university: 'NED',
      department: 'Computer Science',
      semester: '4th Semester',
      whatsapp: '+923001234567',
      onboarding_completed: true,
      ...patch,
    });
  assert.equal(res.status, 200, `onboarding failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

before(async () => {
  ctx = await startTestServer({ seed: true });
  app = ctx.app;
});

after(async () => {
  await ctx.cleanup();
});

/* ---------------------------------- Auth ---------------------------------- */

describe('auth', () => {
  test('signs up a .edu.pk student as automatically verified', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'New.Student@NEDUET.edu.pk',
      password: 'Campus123!',
      full_name: 'New Student',
    });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'new.student@neduet.edu.pk');
    assert.equal(res.body.profile.is_verified, true);
    assert.equal(res.body.profile.verification_status, 'approved');
    assert.equal(res.body.profile.verification_method, 'edu_email');
    assert.ok(res.body.profile.verified_at);
    assert.equal(res.body.profile.password_hash, undefined);
  });

  test('signs up a personal-email student as unverified and rejects duplicates', async () => {
    const email = uniqueEmail('personal');
    const res = await request(app).post('/api/auth/signup').send({
      email,
      password: 'Campus123!',
      full_name: 'Personal Email',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.profile.is_verified, false);
    assert.equal(res.body.profile.verification_status, 'none');

    const duplicate = await request(app).post('/api/auth/signup').send({
      email: email.toUpperCase(),
      password: 'Campus123!',
      full_name: 'Duplicate',
    });
    assert.equal(duplicate.status, 409);
  });

  test('rejects invalid signup input', async () => {
    const badEmail = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'not-an-email', password: 'Campus123!' });
    assert.equal(badEmail.status, 400);
    const shortPassword = await request(app)
      .post('/api/auth/signup')
      .send({ email: uniqueEmail(), password: 'short' });
    assert.equal(shortPassword.status, 400);
  });

  test('demo seed users can sign in with the seeded password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha.siddiqui@neduet.edu.pk', password: 'Campus123!' });
    assert.equal(res.status, 200);
    assert.equal(res.body.profile.full_name, 'Ayesha Siddiqui');
    assert.equal(res.body.profile.onboarding_completed, true);
    assert.equal(res.body.profile.is_admin, false);

    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha.siddiqui@neduet.edu.pk', password: 'WrongPassword!' });
    assert.equal(wrong.status, 401);
  });

  test('GET /api/auth/me requires a valid token', async () => {
    const anonymous = await request(app).get('/api/auth/me');
    assert.equal(anonymous.status, 401);

    const badToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');
    assert.equal(badToken.status, 401);

    const session = await signup();
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${session.token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.id, session.user.id);
    assert.equal(me.body.profile.email, session.email);
  });

  test('forgot-password → reset-password flow works and is single-use', async () => {
    const session = await signup();
    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: session.email });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.reset_url, 'test env should expose the reset link');
    const token = new URL(forgot.body.reset_url).searchParams.get('reset_token');
    assert.ok(token);

    // Unknown emails get the same answer without a link.
    const unknown = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    assert.equal(unknown.status, 200);
    assert.equal(unknown.body.reset_url, undefined);

    const weak = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'short' });
    assert.equal(weak.status, 400);

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewPassword456!' });
    assert.equal(reset.status, 200);
    assert.ok(reset.body.token);

    const reused = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'AnotherPassword789!' });
    assert.equal(reused.status, 400);

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: session.email, password: session.password });
    assert.equal(oldLogin.status, 401);

    // Tokens issued before the reset are revoked by the session_version bump.
    const staleToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${session.token}`);
    assert.equal(staleToken.status, 401);

    const freshToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reset.body.token}`);
    assert.equal(freshToken.status, 200);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: session.email, password: 'NewPassword456!' });
    assert.equal(newLogin.status, 200);
  });
});

/* -------------------------------- Profiles -------------------------------- */

describe('profiles & verification', () => {
  test('PATCH /api/profiles/me updates allowed fields and rejects protected ones', async () => {
    const session = await signup();

    const protectedAttempt = await request(app)
      .patch('/api/profiles/me')
      .set('Authorization', `Bearer ${session.token}`)
      .send({ is_admin: true, is_verified: true, contributor_points: 999 });
    assert.equal(protectedAttempt.status, 400);

    const invalidWhatsapp = await request(app)
      .patch('/api/profiles/me')
      .set('Authorization', `Bearer ${session.token}`)
      .send({ whatsapp: '12345' });
    assert.equal(invalidWhatsapp.status, 400);

    const ok = await request(app)
      .patch('/api/profiles/me')
      .set('Authorization', `Bearer ${session.token}`)
      .send({
        full_name: 'Updated Name',
        university: 'KU',
        department: 'Physics',
        semester: '2nd Semester',
        whatsapp: '+923009998877',
      });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.full_name, 'Updated Name');
    assert.equal(ok.body.university, 'KU');
    assert.equal(ok.body.whatsapp, '+923009998877');

    const publicView = await request(app).get(`/api/profiles/${session.user.id}`);
    assert.equal(publicView.status, 200);
    assert.equal(publicView.body.id, session.user.id);
    assert.equal(publicView.body.email, undefined);
    assert.equal(publicView.body.whatsapp, undefined);
    assert.equal(publicView.body.is_admin, undefined);
    assert.equal(publicView.body.id_card_path, undefined);
  });

  test('student ID upload → admin approve / reject flow with private signed preview', async () => {
    const student = await signup();
    const admin = await signup();
    await ctx.collections().profiles.updateOne({ _id: admin.user.id }, { $set: { is_admin: true } });

    // Normal users cannot reach admin endpoints.
    const forbidden = await request(app)
      .get('/api/admin/profiles')
      .set('Authorization', `Bearer ${student.token}`);
    assert.equal(forbidden.status, 403);

    // Wrong file type is rejected.
    const badUpload = await request(app)
      .post('/api/profiles/me/student-id')
      .set('Authorization', `Bearer ${student.token}`)
      .attach('file', Buffer.from('hello'), { filename: 'id.txt', contentType: 'text/plain' });
    assert.equal(badUpload.status, 400);

    const upload = await request(app)
      .post('/api/profiles/me/student-id')
      .set('Authorization', `Bearer ${student.token}`)
      .attach('file', PNG, { filename: 'id.png', contentType: 'image/png' });
    assert.equal(upload.status, 200, JSON.stringify(upload.body));
    assert.equal(upload.body.verification_status, 'pending');
    assert.equal(upload.body.verification_method, 'student_id');
    assert.equal(upload.body.is_verified, false);
    const storedPath = upload.body.id_card_path;
    assert.ok(storedPath);
    assert.ok(fs.existsSync(path.join(uploadDir, storedPath)));

    // Private files are not exposed through the public static mounts.
    const direct = await request(app).get(`/uploads/${storedPath}`);
    assert.equal(direct.status, 404);

    // Admin queue includes a time-limited signed URL for the uploaded ID.
    const queue = await request(app)
      .get('/api/admin/profiles')
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(queue.status, 200);
    const row = queue.body.profiles.find((item) => item.id === student.user.id);
    assert.ok(row);
    assert.equal(row.verification_status, 'pending');
    const signedUrl = queue.body.signedUrls[storedPath];
    assert.ok(signedUrl, 'signed URL must be present for the ID card path');
    assert.ok(signedUrl.includes('/api/uploads/private?'));
    assert.ok(signedUrl.includes('sig='));

    const signedPath = signedUrl.replace(/^https?:\/\/[^/]+/, '');
    const preview = await request(app).get(signedPath);
    assert.equal(preview.status, 200);
    assert.ok(preview.headers['content-type'].includes('image/png'));

    const tampered = await request(app).get(signedPath.replace(/sig=[0-9a-f]+/, 'sig=deadbeef'));
    assert.equal(tampered.status, 403);

    // Approve.
    const approve = await request(app)
      .post(`/api/admin/profiles/${student.user.id}/verification`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ approve: true, reason: null });
    assert.equal(approve.status, 200);
    assert.equal(approve.body.profile.is_verified, true);
    assert.equal(approve.body.profile.verification_status, 'approved');
    assert.ok(approve.body.profile.verified_at);

    const verifiedMe = await request(app)
      .get('/api/profiles/me')
      .set('Authorization', `Bearer ${student.token}`);
    assert.equal(verifiedMe.body.is_verified, true);

    // Already verified accounts cannot submit again.
    const resubmit = await request(app)
      .post('/api/profiles/me/student-id')
      .set('Authorization', `Bearer ${student.token}`)
      .attach('file', PNG, { filename: 'id.png', contentType: 'image/png' });
    assert.equal(resubmit.status, 400);

    // Reject flow on a fresh pending student.
    const rejectedStudent = await signup();
    const pendingUpload = await request(app)
      .post('/api/profiles/me/student-id')
      .set('Authorization', `Bearer ${rejectedStudent.token}`)
      .attach('file', PNG, { filename: 'id.png', contentType: 'image/png' });
    assert.equal(pendingUpload.status, 200);

    const reject = await request(app)
      .post(`/api/admin/profiles/${rejectedStudent.user.id}/verification`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ approve: false, reason: 'The photo is blurry.' });
    assert.equal(reject.status, 200);
    assert.equal(reject.body.profile.verification_status, 'rejected');
    assert.equal(reject.body.profile.is_verified, false);
    assert.equal(reject.body.profile.verification_rejection_reason, 'The photo is blurry.');

    // Rejected students can upload a clearer photo; the reason clears.
    const retry = await request(app)
      .post('/api/profiles/me/student-id')
      .set('Authorization', `Bearer ${rejectedStudent.token}`)
      .attach('file', PNG, { filename: 'better.png', contentType: 'image/png' });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.verification_status, 'pending');
    assert.equal(retry.body.verification_rejection_reason, null);
  });
});

/* ---------------------------- Listings & requests -------------------------- */

describe('listings', () => {
  test('posting requires onboarding, validates input, and enforces ownership', async () => {
    const owner = await signup();
    const other = await signup();

    const beforeOnboarding = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Calculus Textbook',
        description: 'Good condition textbook for first year.',
        category: 'Used Books',
        university: 'NED',
        price: 900,
      });
    assert.equal(beforeOnboarding.status, 403);

    await completeOnboarding(owner.token);
    await completeOnboarding(other.token);

    const imageUpload = await request(app)
      .post('/api/uploads/listing-image')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', PNG, { filename: 'cover.png', contentType: 'image/png' });
    assert.equal(imageUpload.status, 201);
    assert.ok(imageUpload.body.url);
    assert.ok(imageUpload.body.path);
    assert.ok(fs.existsSync(path.join(uploadDir, imageUpload.body.path)));

    const badType = await request(app)
      .post('/api/uploads/listing-image')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', Buffer.from('nope'), { filename: 'x.txt', contentType: 'text/plain' });
    assert.equal(badType.status, 400);

    const invalidPrice = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Calculus Textbook',
        description: 'Good condition textbook for first year.',
        category: 'Used Books',
        university: 'NED',
        price: -5,
      });
    assert.equal(invalidPrice.status, 400);

    const stealingPath = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${other.token}`)
      .send({
        title: 'Stolen image listing',
        description: 'Trying to reference another user image.',
        category: 'Used Books',
        university: 'NED',
        price: 100,
        image_url: imageUpload.body.url,
        image_path: imageUpload.body.path,
      });
    assert.equal(stealingPath.status, 400);

    const created = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Calculus Textbook Early Transcendentals',
        description: 'Good condition textbook for first year.',
        category: 'Used Books',
        university: 'NED',
        price: 900,
        image_url: imageUpload.body.url,
        image_path: imageUpload.body.path,
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.status, 'active');
    assert.equal(created.body.owner.id, owner.user.id);
    assert.equal(created.body.owner.whatsapp, '+923001234567');
    const listingId = created.body.id;

    const search = await request(app).get('/api/listings').query({
      status: 'active',
      category: 'Used Books',
      university: 'NED',
      search: 'Early Transcendentals',
    });
    assert.equal(search.status, 200);
    assert.equal(search.body.total, 1);
    assert.equal(search.body.data[0].id, listingId);
    assert.equal(search.body.data[0].owner.full_name, 'Onboarded Student');
    assert.equal(search.body.data[0].owner.whatsapp, undefined);

    const categories = await request(app).get('/api/listings').query({
      status: 'active',
      categories: 'Used Books,Campus Services',
      university: 'NED',
    });
    assert.equal(categories.status, 200);
    assert.ok(categories.body.total >= 1);
    assert.ok(categories.body.data.every((item) => ['Used Books', 'Campus Services'].includes(item.category)));

    const detail = await request(app).get(`/api/listings/${listingId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.owner.department, 'Computer Science');
    assert.equal(detail.body.owner.whatsapp, '+923001234567');
    assert.equal(detail.body.owner.email, undefined);

    const forbiddenPatch = await request(app)
      .patch(`/api/listings/${listingId}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ status: 'sold' });
    assert.equal(forbiddenPatch.status, 403);

    const badStatus = await request(app)
      .patch(`/api/listings/${listingId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'deleted' });
    assert.equal(badStatus.status, 400);

    const sold = await request(app)
      .patch(`/api/listings/${listingId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'sold' });
    assert.equal(sold.status, 200);
    assert.equal(sold.body.status, 'sold');

    const activeSearch = await request(app).get('/api/listings').query({
      status: 'active',
      search: 'Early Transcendentals',
    });
    assert.equal(activeSearch.body.total, 0);

    const forbiddenDelete = await request(app)
      .delete(`/api/listings/${listingId}`)
      .set('Authorization', `Bearer ${other.token}`);
    assert.equal(forbiddenDelete.status, 403);

    const removed = await request(app)
      .delete(`/api/listings/${listingId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(removed.status, 200);
    assert.equal(fs.existsSync(path.join(uploadDir, imageUpload.body.path)), false);

    const gone = await request(app).get(`/api/listings/${listingId}`);
    assert.equal(gone.status, 404);
  });

  test('tutoring listings require subjects, rate type and mode', async () => {
    const tutor = await signup();
    await completeOnboarding(tutor.token);

    const missing = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${tutor.token}`)
      .send({
        title: 'Calculus II Peer Tutoring',
        description: 'Weekly one-on-one sessions before finals.',
        category: 'Peer Tutoring',
        university: 'NED',
        price: 1200,
      });
    assert.equal(missing.status, 400);

    const created = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${tutor.token}`)
      .send({
        title: 'Calculus II Peer Tutoring',
        description: 'Weekly one-on-one sessions before finals.',
        category: 'Peer Tutoring',
        university: 'NED',
        price: 1200,
        subjects_taught: 'Calculus II, Linear Algebra',
        rate_type: 'per_hour',
        mode: 'both',
        offers_free_demo: true,
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.subjects_taught, 'Calculus II, Linear Algebra');
    assert.equal(created.body.offers_free_demo, true);

    const tutors = await request(app).get('/api/listings').query({
      status: 'active',
      category: 'Peer Tutoring',
      rate_type: 'per_hour',
      offers_free_demo: 'true',
    });
    assert.equal(tutors.status, 200);
    assert.ok(tutors.body.data.some((item) => item.id === created.body.id));
  });
});

describe('requests', () => {
  test('supports paid and free-note requests with owner-only updates', async () => {
    const owner = await signup();
    const other = await signup();
    await completeOnboarding(owner.token);
    await completeOnboarding(other.token);

    const freeNote = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Need Organic Chemistry solved notes',
        description: 'Looking for solved past papers for second year.',
        category: 'Free Notes',
        university: 'KU',
        request_kind: 'free_note',
      });
    assert.equal(freeNote.status, 201, JSON.stringify(freeNote.body));
    assert.equal(freeNote.body.request_kind, 'free_note');
    assert.equal(freeNote.body.budget, 0);
    assert.equal(freeNote.body.status, 'open');

    const wrongBudgetFreeNote = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Free notes with budget',
        description: 'Looking for solved past papers for second year.',
        category: 'Free Notes',
        university: 'KU',
        request_kind: 'free_note',
        budget: 500,
      });
    // Free-note requests ignore/zero the budget rather than accepting money.
    assert.equal(wrongBudgetFreeNote.status, 201);
    assert.equal(wrongBudgetFreeNote.body.budget, 0);

    const paid = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Wanted: Engineering Drawing Kit',
        description: 'Need a complete kit in usable condition.',
        category: 'Lab & Engineering Kits',
        university: 'NED',
        budget: 1500,
        request_kind: 'paid',
      });
    assert.equal(paid.status, 201);
    assert.equal(paid.body.request_kind, 'paid');
    assert.equal(paid.body.budget, 1500);
    assert.equal(paid.body.owner.whatsapp, '+923001234567');

    const invalidBudget = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Wanted: Engineering Drawing Kit',
        description: 'Need a complete kit in usable condition.',
        category: 'Lab & Engineering Kits',
        university: 'NED',
        budget: 'lots',
      });
    assert.equal(invalidBudget.status, 400);

    const openList = await request(app).get('/api/requests').query({
      status: 'open',
      request_kind: 'paid',
      university: 'NED',
      search: 'Drawing Kit',
    });
    assert.equal(openList.status, 200);
    assert.ok(openList.body.data.some((item) => item.id === paid.body.id));
    assert.ok(openList.body.data.every((item) => item.request_kind === 'paid'));

    const detail = await request(app).get(`/api/requests/${paid.body.id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.owner.id, owner.user.id);
    assert.equal(detail.body.owner.whatsapp, '+923001234567');

    const forbidden = await request(app)
      .patch(`/api/requests/${paid.body.id}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ status: 'fulfilled' });
    assert.equal(forbidden.status, 403);

    const fulfilled = await request(app)
      .patch(`/api/requests/${paid.body.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'fulfilled' });
    assert.equal(fulfilled.status, 200);
    assert.equal(fulfilled.body.status, 'fulfilled');

    const forbiddenDelete = await request(app)
      .delete(`/api/requests/${paid.body.id}`)
      .set('Authorization', `Bearer ${other.token}`);
    assert.equal(forbiddenDelete.status, 403);

    const removed = await request(app)
      .delete(`/api/requests/${paid.body.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(removed.status, 200);
    assert.equal((await request(app).get(`/api/requests/${paid.body.id}`)).status, 404);
  });
});

/* ----------------------------- Study Vault -------------------------------- */

describe('resources', () => {
  test('upload earns +10 Karma, delete refunds it and removes the stored PDF', async () => {
    const uploader = await signup();
    const other = await signup();
    await completeOnboarding(uploader.token);
    await completeOnboarding(other.token);

    const pdfUpload = await request(app)
      .post('/api/uploads/resource')
      .set('Authorization', `Bearer ${uploader.token}`)
      .attach('file', PDF, { filename: 'notes.pdf', contentType: 'application/pdf' });
    assert.equal(pdfUpload.status, 201, JSON.stringify(pdfUpload.body));
    assert.ok(pdfUpload.body.url.endsWith('.pdf'));
    assert.ok(fs.existsSync(path.join(uploadDir, pdfUpload.body.path)));

    const badPdf = await request(app)
      .post('/api/uploads/resource')
      .set('Authorization', `Bearer ${uploader.token}`)
      .attach('file', PNG, { filename: 'notes.png', contentType: 'image/png' });
    assert.equal(badPdf.status, 400);

    const missingFileRef = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${other.token}`)
      .send({
        title: 'Hijacked notes',
        description: '',
        university: 'NED',
        department: 'Computer Science',
        semester: 3,
        course_name: 'Data Structures',
        resource_type: 'Note',
        file_or_link_url: pdfUpload.body.url,
        is_external_link: false,
        file_path: pdfUpload.body.path,
      });
    assert.equal(missingFileRef.status, 400);

    const created = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${uploader.token}`)
      .send({
        title: 'Data Structures Complete Notes',
        description: 'Covers stacks, queues, trees and graphs with examples.',
        university: 'NED',
        department: 'Computer Science',
        semester: 3,
        course_name: 'Data Structures',
        resource_type: 'Note',
        file_or_link_url: pdfUpload.body.url,
        is_external_link: false,
        file_path: pdfUpload.body.path,
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.downloads_count, 0);
    assert.equal(created.body.uploader.id, uploader.user.id);
    assert.equal(created.body.uploader.contributor_points, 10);

    const meAfterUpload = await request(app)
      .get('/api/profiles/me')
      .set('Authorization', `Bearer ${uploader.token}`);
    assert.equal(meAfterUpload.body.contributor_points, 10);

    const first = await request(app).post(`/api/resources/${created.body.id}/download`);
    assert.equal(first.status, 200);
    assert.equal(first.body.downloads_count, 1);
    const second = await request(app).post(`/api/resources/${created.body.id}/download`);
    assert.equal(second.body.downloads_count, 2);

    const listed = await request(app).get('/api/resources').query({
      uploaded_by: uploader.user.id,
      university: 'NED',
      semester: '3',
    });
    assert.equal(listed.status, 200);
    assert.equal(listed.body.total, 1);
    assert.equal(listed.body.data[0].downloads_count, 2);
    assert.equal(listed.body.data[0].uploader.whatsapp, '+923001234567');

    // Free-to-Paid bridge: no tutor listing yet.
    const bridgeNone = await request(app).get(`/api/resources/${created.body.id}/tutor`);
    assert.equal(bridgeNone.status, 200);
    assert.equal(bridgeNone.body.listing, null);

    const tutorListing = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${uploader.token}`)
      .send({
        title: 'Data Structures Crash Course',
        description: 'Exam-focused sessions on trees, graphs and hashing.',
        category: 'Peer Tutoring',
        university: 'NED',
        price: 2500,
        subjects_taught: 'Data Structures',
        rate_type: 'crash_course',
        mode: 'online',
        offers_free_demo: true,
      });
    assert.equal(tutorListing.status, 201);

    const bridge = await request(app).get(`/api/resources/${created.body.id}/tutor`);
    assert.equal(bridge.status, 200);
    assert.equal(bridge.body.listing.id, tutorListing.body.id);
    assert.equal(bridge.body.listing.offers_free_demo, true);

    const forbidden = await request(app)
      .delete(`/api/resources/${created.body.id}`)
      .set('Authorization', `Bearer ${other.token}`);
    assert.equal(forbidden.status, 403);

    const removed = await request(app)
      .delete(`/api/resources/${created.body.id}`)
      .set('Authorization', `Bearer ${uploader.token}`);
    assert.equal(removed.status, 200);
    assert.equal(fs.existsSync(path.join(uploadDir, pdfUpload.body.path)), false);

    const meAfterDelete = await request(app)
      .get('/api/profiles/me')
      .set('Authorization', `Bearer ${uploader.token}`);
    assert.equal(meAfterDelete.body.contributor_points, 0);
  });

  test('external-link resources work and seeded Vault data is queryable', async () => {
    const uploader = await signup();
    await completeOnboarding(uploader.token);

    const created = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${uploader.token}`)
      .send({
        title: 'Linear Algebra YouTube Playlist',
        description: 'Visual intuition for vectors and matrices.',
        university: 'NED',
        department: 'Computer Science',
        semester: 3,
        course_name: 'Linear Algebra',
        resource_type: 'YouTube Playlist',
        file_or_link_url: 'https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab',
        is_external_link: true,
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.is_external_link, true);

    const all = await request(app).get('/api/resources').query({ limit: 300 });
    assert.equal(all.status, 200);
    // 8 seeded resources + the external-link resource created above (the
    // uploaded PDF from the previous test was deleted again).
    assert.ok(all.body.total >= 9);
    assert.ok(all.body.data.every((item) => item.uploader && item.uploader.full_name));
  });
});

/* --------------------------------- Reviews -------------------------------- */

describe('reviews', () => {
  test('upserts one review per reviewer and recomputes rating averages', async () => {
    const reviewee = await signup();
    const reviewerA = await signup();
    const reviewerB = await signup();
    await completeOnboarding(reviewerA.token);
    await completeOnboarding(reviewerB.token);

    const selfReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${reviewee.token}`)
      .send({ reviewee_id: reviewee.user.id, rating: 5, comment: 'I am great' });
    assert.equal(selfReview.status, 400);

    const badRating = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${reviewerA.token}`)
      .send({ reviewee_id: reviewee.user.id, rating: 9, comment: 'Too many stars' });
    assert.equal(badRating.status, 400);

    const first = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${reviewerA.token}`)
      .send({ reviewee_id: reviewee.user.id, rating: 5, comment: 'Great to deal with.' });
    assert.equal(first.status, 201);
    assert.deepEqual(first.body.reviewee_stats, { rating_average: 5, rating_count: 1 });
    assert.equal(first.body.reviewer.id, reviewerA.user.id);
    assert.equal(first.body.reviewer.email, undefined);

    // Same reviewer submits again → updated, not duplicated.
    const updated = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${reviewerA.token}`)
      .send({ reviewee_id: reviewee.user.id, rating: 3, comment: 'Decent after all.' });
    assert.equal(updated.status, 201);
    assert.deepEqual(updated.body.reviewee_stats, { rating_average: 3, rating_count: 1 });

    const second = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${reviewerB.token}`)
      .send({ reviewee_id: reviewee.user.id, rating: 4, comment: 'Helpful and on time.' });
    assert.equal(second.status, 201);
    assert.deepEqual(second.body.reviewee_stats, { rating_average: 3.5, rating_count: 2 });

    const profile = await request(app).get(`/api/profiles/${reviewee.user.id}`);
    assert.equal(profile.body.rating_average, 3.5);
    assert.equal(profile.body.rating_count, 2);

    const list = await request(app).get('/api/reviews').query({ reviewee_id: reviewee.user.id });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.length, 2);
    assert.ok(list.body.data.every((item) => item.reviewer && item.reviewer.id));
    assert.ok(list.body.data.every((item) => item.reviewer.email === undefined));
  });

  test('seeded reviews produced aggregate ratings on demo profiles', async () => {
    const hamza = await request(app)
      .post('/api/auth/login')
      .send({ email: 'hamza.tariq@neduet.edu.pk', password: 'Campus123!' });
    assert.equal(hamza.status, 200);
    // Two seeded reviews: 5 and 4 → 4.5
    assert.equal(hamza.body.profile.rating_average, 4.5);
    assert.equal(hamza.body.profile.rating_count, 2);
  });
});

/* ------------------------------- Public API ------------------------------- */

describe('public endpoints & health', () => {
  test('health endpoint reports ok and local storage in tests', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.storage, 'local');
  });

  test('unknown routes return a JSON 404 and malformed JSON returns 400', async () => {
    const missing = await request(app).get('/api/does-not-exist');
    assert.equal(missing.status, 404);
    assert.ok(missing.body.error);

    const malformed = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(malformed.status, 400);
  });

  test('seeded data shapes match the frontend contract', async () => {
    const listings = await request(app).get('/api/listings').query({ status: 'active', limit: 60 });
    assert.equal(listings.status, 200);
    assert.ok(listings.body.total >= 10);
    const sample = listings.body.data[0];
    for (const field of ['id', 'user_id', 'title', 'description', 'category', 'university', 'price', 'status', 'created_at', 'owner']) {
      assert.ok(sample[field] !== undefined, `listing missing ${field}`);
    }
    assert.ok(UUID_REGEX.test(sample.id));
    for (const field of ['id', 'full_name', 'university', 'is_verified', 'rating_average', 'rating_count', 'contributor_points']) {
      assert.ok(sample.owner[field] !== undefined, `owner missing ${field}`);
    }

    const requests = await request(app).get('/api/requests').query({ status: 'open', limit: 60 });
    assert.equal(requests.status, 200);
    assert.ok(requests.body.total >= 6);
    assert.ok(requests.body.data[0].owner.whatsapp);

    const resources = await request(app).get('/api/resources').query({ limit: 300 });
    assert.equal(resources.status, 200);
    assert.ok(resources.body.total >= 8);
    assert.ok(typeof resources.body.data[0].uploader.contributor_points === 'number');
  });
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
