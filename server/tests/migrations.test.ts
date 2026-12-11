import mongoose from 'mongoose';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/db';

// Migration files are plain CommonJS (the format migrate-mongo expects).
/* eslint-disable @typescript-eslint/no-require-imports */
const createIndexes = require('../migrations/20261211000001-create-indexes');
const seedAdmin = require('../migrations/20261211000002-seed-admin');

const db = () => mongoose.connection.db!;
const indexKeys = async (collection: string) =>
  (await db().collection(collection).indexes()).map((i) => ({ key: JSON.stringify(i.key), unique: !!i.unique, ttl: i.expireAfterSeconds }));

beforeAll(connectTestDb);
afterEach(async () => {
  await clearTestDb();
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_NAME;
});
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

describe('20261211000002-seed-admin', () => {
  const setAdminEnv = () => {
    process.env.ADMIN_EMAIL = 'Admin@Example.com';
    process.env.ADMIN_PASSWORD = 'S3cure-Admin-Pass';
    process.env.ADMIN_NAME = 'Site Admin';
  };

  it('creates an admin with a hashed password and a lower-cased email', async () => {
    setAdminEnv();
    await seedAdmin.up(db());
    const admin = await db().collection('users').findOne({ email: 'admin@example.com' });
    expect(admin).toMatchObject({ name: 'Site Admin', role: 'admin' });
    expect(admin?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(JSON.stringify(admin)).not.toContain('S3cure-Admin-Pass');
  });

  it('is idempotent and never overwrites an existing user', async () => {
    setAdminEnv();
    await seedAdmin.up(db());
    const before = await db().collection('users').findOne({ email: 'admin@example.com' });
    process.env.ADMIN_PASSWORD = 'a-different-password';
    await seedAdmin.up(db());
    expect(await db().collection('users').countDocuments()).toBe(1);
    expect((await db().collection('users').findOne({ email: 'admin@example.com' }))?.passwordHash).toBe(before?.passwordHash);
  });

  it('does nothing when ADMIN_EMAIL / ADMIN_PASSWORD are not set', async () => {
    await seedAdmin.up(db());
    expect(await db().collection('users').countDocuments()).toBe(0);
  });

  it('refuses a weak password', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.ADMIN_PASSWORD = 'short';
    await expect(seedAdmin.up(db())).rejects.toThrow(/at least 8/i);
  });

  it('down removes only the seeded admin', async () => {
    setAdminEnv();
    await db().collection('users').insertOne({ email: 'someone@example.com', role: 'user' });
    await seedAdmin.up(db());
    await seedAdmin.down(db());
    const emails = (await db().collection('users').find().toArray()).map((u) => u.email);
    expect(emails).toEqual(['someone@example.com']);
  });

  it('can log in through the API after seeding', async () => {
    setAdminEnv();
    await seedAdmin.up(db());
    const { createApp } = await import('../src/app');
    const request = (await import('supertest')).default;
    const res = await request(createApp()).post('/api/auth/login').send({ email: 'admin@example.com', password: 'S3cure-Admin-Pass' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });
});
