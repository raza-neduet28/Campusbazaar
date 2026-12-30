import { MongoClient } from 'mongodb';

let client = null;
let database = null;

async function createIndexSafe(collection, spec, options = {}) {
  try {
    await collection.createIndex(spec, options);
  } catch (error) {
    // Two index builds with the same name but different options can race when
    // several dev servers boot at once. Everything else should surface.
    if (error?.codeName !== 'IndexOptionsConflict' && error?.code !== 85) {
      throw error;
    }
  }
}

export async function ensureIndexes(db) {
  const profiles = db.collection('profiles');
  await createIndexSafe(profiles, { email: 1 }, { unique: true, name: 'profiles_email_unique' });
  await createIndexSafe(profiles, { verification_status: 1 }, { name: 'profiles_verification_status_idx' });
  await createIndexSafe(profiles, { university: 1 }, { name: 'profiles_university_idx' });

  const listings = db.collection('listings');
  await createIndexSafe(listings, { status: 1, created_at: -1 }, { name: 'listings_status_created_idx' });
  await createIndexSafe(listings, { category: 1 }, { name: 'listings_category_idx' });
  await createIndexSafe(listings, { university: 1 }, { name: 'listings_university_idx' });
  await createIndexSafe(listings, { user_id: 1 }, { name: 'listings_user_id_idx' });
  await createIndexSafe(listings, { price: 1 }, { name: 'listings_price_idx' });

  const requests = db.collection('requests');
  await createIndexSafe(requests, { status: 1, created_at: -1 }, { name: 'requests_status_created_idx' });
  await createIndexSafe(requests, { category: 1 }, { name: 'requests_category_idx' });
  await createIndexSafe(requests, { university: 1 }, { name: 'requests_university_idx' });
  await createIndexSafe(requests, { user_id: 1 }, { name: 'requests_user_id_idx' });
  await createIndexSafe(requests, { request_kind: 1 }, { name: 'requests_kind_idx' });

  const resources = db.collection('resources');
  await createIndexSafe(
    resources,
    { university: 1, department: 1, semester: 1, created_at: -1 },
    { name: 'resources_folder_idx' },
  );
  await createIndexSafe(resources, { resource_type: 1 }, { name: 'resources_type_idx' });
  await createIndexSafe(resources, { course_name: 1 }, { name: 'resources_course_idx' });
  await createIndexSafe(resources, { uploaded_by: 1 }, { name: 'resources_uploader_idx' });
  await createIndexSafe(resources, { downloads_count: -1 }, { name: 'resources_downloads_idx' });

  const reviews = db.collection('reviews');
  await createIndexSafe(
    reviews,
    { reviewer_id: 1, reviewee_id: 1 },
    { unique: true, name: 'reviews_one_per_student' },
  );
  await createIndexSafe(reviews, { reviewee_id: 1, created_at: -1 }, { name: 'reviews_reviewee_created_idx' });
  await createIndexSafe(reviews, { reviewer_id: 1 }, { name: 'reviews_reviewer_idx' });
}

/**
 * Connect once per process. Tests pass an in-memory MongoDB URI; production
 * passes the MongoDB Atlas connection string from MONGODB_URI.
 */
export async function connectDb(uri = '', dbName = '') {
  if (database) return database;
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Copy server/.env.example to server/.env and add your MongoDB Atlas connection string.',
    );
  }
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  database = client.db(dbName || undefined);
  await ensureIndexes(database);
  return database;
}

export function getDb() {
  if (!database) {
    throw new Error('Database is not connected yet.');
  }
  return database;
}

export function collections() {
  const db = getDb();
  return {
    profiles: db.collection('profiles'),
    listings: db.collection('listings'),
    requests: db.collection('requests'),
    resources: db.collection('resources'),
    reviews: db.collection('reviews'),
  };
}

export async function closeDb() {
  if (client) {
    await client.close();
  }
  client = null;
  database = null;
}
