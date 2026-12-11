import mongoose from 'mongoose';

/**
 * Integration tests run against a real local MongoDB, but in a throwaway database
 * (unique per Jest worker) that is dropped afterwards, so the dev database is never touched.
 * Override the server with TEST_MONGODB_URI (a base URI without a database name).
 */
const baseUri = process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017';
const dbName = `event_management_test_${process.pid}`;

/** Connects mongoose to the throwaway test database. Call in beforeAll. */
export async function connectTestDb(): Promise<void> {
  await mongoose.connect(`${baseUri}/${dbName}`);
}

/** Empties every collection so tests stay independent. Call in afterEach. */
export async function clearTestDb(): Promise<void> {
  // Ask the server (not just registered Mongoose models) so raw-driver writes are cleared too.
  const collections = await mongoose.connection.db!.listCollections().toArray();
  await Promise.all(collections.map((c) => mongoose.connection.db!.collection(c.name).deleteMany({})));
}

/** Drops the throwaway database and disconnects. Call in afterAll. */
export async function disconnectTestDb(): Promise<void> {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

