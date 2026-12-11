import mongoose from 'mongoose';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);

it('connects to the throwaway test MongoDB and can write', async () => {
  const col = mongoose.connection.collection('smoke');
  await col.insertOne({ a: 1 });
  expect(await col.countDocuments()).toBe(1);
  await clearTestDb();
  expect(await col.countDocuments()).toBe(0);
});


