import mongoose from 'mongoose';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

// Migration files are plain CommonJS (the format migrate-mongo expects).
/* eslint-disable @typescript-eslint/no-require-imports */
const createIndexes = require('../../migrations/20261211000001-create-indexes');
const removeDbAdmins = require('../../migrations/20261211000003-remove-db-admins');

const db = () => mongoose.connection.db!;
const indexKeys = async (collection: string) =>
  (await db().collection(collection).indexes()).map((i) => ({ key: JSON.stringify(i.key), unique: !!i.unique, ttl: i.expireAfterSeconds }));

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('20261211000001-create-indexes', () => {
  it('creates the unique and lookup indexes the app relies on', async () => {
    await createIndexes.up(db());

    expect(await indexKeys('users')).toContainEqual({ key: '{"email":1}', unique: true, ttl: undefined });
    expect(await indexKeys('events')).toEqual(
      expect.arrayContaining([
        { key: '{"code":1}', unique: true, ttl: undefined },
        { key: '{"date":1}', unique: false, ttl: undefined },
      ]),
    );
    expect(await indexKeys('bookings')).toEqual(
      expect.arrayContaining([
        { key: '{"userId":1}', unique: false, ttl: undefined },
        { key: '{"eventId":1}', unique: false, ttl: undefined },
      ]),
    );
    expect(await indexKeys('refreshtokens')).toEqual(
      expect.arrayContaining([
        { key: '{"jti":1}', unique: true, ttl: undefined },
        { key: '{"expiresAt":1}', unique: false, ttl: 0 },
      ]),
    );
  });

  it('is safe to run twice', async () => {
    await createIndexes.up(db());
    await expect(createIndexes.up(db())).resolves.not.toThrow();
  });

  it('enforces unique event codes at the database level', async () => {
    await createIndexes.up(db());
    const events = db().collection('events');
    await events.insertOne({ code: 'X1' });
    await expect(events.insertOne({ code: 'X1' })).rejects.toMatchObject({ code: 11000 });
  });

  it('down removes the indexes it created but keeps _id', async () => {
    await createIndexes.up(db());
    await createIndexes.down(db());
    expect((await indexKeys('events')).map((i) => i.key)).toEqual(['{"_id":1}']);
  });
});

describe('20261211000003-remove-db-admins', () => {
  const users = () => db().collection('users');
  const tokens = () => db().collection('refreshtokens');

  it('deletes admin users and their refresh tokens but keeps normal users', async () => {
    const admin = await users().insertOne({ email: 'old-admin@example.com', role: 'admin' });
    const normal = await users().insertOne({ email: 'someone@example.com', role: 'user' });
    await tokens().insertMany([
      { userId: admin.insertedId, jti: 'a' },
      { userId: normal.insertedId, jti: 'b' },
    ]);

    await removeDbAdmins.up(db());

    expect((await users().find().toArray()).map((u) => u.email)).toEqual(['someone@example.com']);
    expect((await tokens().find().toArray()).map((t) => t.jti)).toEqual(['b']);
  });

  it('is safe to run when there are no admins', async () => {
    await users().insertOne({ email: 'someone@example.com', role: 'user' });
    await expect(removeDbAdmins.up(db())).resolves.not.toThrow();
    expect(await users().countDocuments()).toBe(1);
  });

  it('down is a no-op (deleted credentials are not restored)', async () => {
    await expect(removeDbAdmins.down(db())).resolves.not.toThrow();
  });

  it('no longer ships the seed-admin migration', () => {
    expect(() => require.resolve('../../migrations/20261211000002-seed-admin')).toThrow();
  });
});
