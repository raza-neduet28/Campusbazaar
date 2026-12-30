/**
 * Promote (or demote) a CampusBazaar account to admin.
 *
 * Usage (from the server/ folder, with MONGODB_URI configured):
 *   npm run make-admin -- raza.neduet28@gmail.com
 *   npm run make-admin -- someone@example.com false
 *
 * You can also do this in MongoDB Atlas → Browse Collections → campusbazaar →
 * profiles → find the user → set is_admin to true.
 */
import 'dotenv/config';
import { config } from '../config.js';
import { closeDb, collections, connectDb } from '../db.js';
import { normalizeEmail } from '../utils/validate.js';

const email = normalizeEmail(process.argv[2]);
const makeAdmin = String(process.argv[3] ?? 'true').toLowerCase() !== 'false';

if (!email) {
  console.error('Usage: npm run make-admin -- <email> [true|false]');
  process.exit(1);
}

try {
  if (!config.mongodbUri) {
    throw new Error('MONGODB_URI is not set in server/.env.');
  }
  await connectDb(config.mongodbUri, config.mongodbDb);
  const { profiles } = collections();
  const result = await profiles.updateOne(
    { email },
    { $set: { is_admin: makeAdmin, updated_at: new Date() } },
  );
  if (result.matchedCount === 0) {
    throw new Error(`No profile found with email ${email}. Sign up first, then run this script.`);
  }
  console.log(`${email} is now ${makeAdmin ? 'an admin' : 'no longer an admin'}.`);
  await closeDb();
} catch (error) {
  console.error('make-admin failed:', error?.message || error);
  await closeDb().catch(() => {});
  process.exit(1);
}
