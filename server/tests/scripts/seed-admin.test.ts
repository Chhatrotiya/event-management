import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

// The script is plain CommonJS (it is run with `node`), like the migrations.
/* eslint-disable @typescript-eslint/no-require-imports */
const { seedAdmin, SeedError } = require('../../scripts/seed-admin');

const db = () => mongoose.connection.db!;
const users = () => db().collection('users');
const tokens = () => db().collection('refreshtokens');
const INPUT = { email: 'Boss@Example.com', name: 'Site Boss', password: 'Boss-Pass-1' };

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('seedAdmin: first run', () => {
  it('creates one admin user with a hashed password and a lower-cased email', async () => {
    const result = await seedAdmin(db(), INPUT);
    expect(result).toEqual({ status: 'created', email: 'boss@example.com' });

    const admin = await users().findOne({ email: 'boss@example.com' });
    expect(admin).toMatchObject({ name: 'Site Boss', role: 'admin' });
    expect(admin!.passwordHash).not.toContain('Boss-Pass-1');
    expect(await bcrypt.compare('Boss-Pass-1', admin!.passwordHash)).toBe(true);
  });

  it('lets the new admin sign in through the normal login endpoint', async () => {
    await seedAdmin(db(), INPUT);
    const res = await request(createApp()).post('/api/auth/login').send({ email: 'boss@example.com', password: 'Boss-Pass-1' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'boss@example.com', role: 'admin' });
  });

  it('accepts a ready-made bcrypt hash instead of a plain password', async () => {
    const passwordHash = bcrypt.hashSync('Hashed-Pass-1', 4);
    await seedAdmin(db(), { email: 'boss@example.com', passwordHash });
    const admin = await users().findOne({ email: 'boss@example.com' });
    expect(admin).toMatchObject({ name: 'Administrator', passwordHash });
  });

  it('defaults the name to Administrator', async () => {
    await seedAdmin(db(), { email: 'boss@example.com', password: 'Boss-Pass-1' });
    expect((await users().findOne({}))!.name).toBe('Administrator');
  });
});

describe('seedAdmin: running it again', () => {
  it('does nothing when an admin already exists and never overwrites the password', async () => {
    await seedAdmin(db(), INPUT);
    const before = await users().findOne({ email: 'boss@example.com' });

    const again = await seedAdmin(db(), { email: 'someone-else@example.com', password: 'Different-Pass-9' });

    expect(again).toEqual({ status: 'exists', email: 'boss@example.com' });
    expect(await users().countDocuments()).toBe(1);
    expect((await users().findOne({ email: 'boss@example.com' }))!.passwordHash).toBe(before!.passwordHash);
  });

  it('refuses to turn an existing normal user into the admin by accident', async () => {
    await users().insertOne({ name: 'Asha', email: 'asha@example.com', passwordHash: 'x', role: 'user' });
    await expect(seedAdmin(db(), { email: 'asha@example.com', password: 'Boss-Pass-1' })).rejects.toThrow(/already registered as a normal user/);
    expect(await users().countDocuments({ role: 'admin' })).toBe(0);
  });
});

describe('seedAdmin: reset (forgotten password or email)', () => {
  it('replaces the password and signs the admin out everywhere', async () => {
    await seedAdmin(db(), INPUT);
    const admin = (await users().findOne({ role: 'admin' }))!;
    await tokens().insertMany([
      { userId: admin._id, jti: 'a' },
      { userId: String(admin._id), jti: 'b' },
      { userId: new mongoose.Types.ObjectId(), jti: 'someone-else' },
    ]);

    const result = await seedAdmin(db(), { ...INPUT, password: 'Brand-New-Pass-2' }, { reset: true });

    expect(result).toEqual({ status: 'reset', email: 'boss@example.com' });
    expect((await tokens().find().toArray()).map((t) => t.jti)).toEqual(['someone-else']);
    const app = createApp();
    expect((await request(app).post('/api/auth/login').send({ email: 'boss@example.com', password: 'Boss-Pass-1' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'boss@example.com', password: 'Brand-New-Pass-2' })).status).toBe(200);
  });

  it('can also change the email when the old one is forgotten (only one admin exists)', async () => {
    await seedAdmin(db(), INPUT);
    const result = await seedAdmin(db(), { email: 'new-boss@example.com', password: 'Brand-New-Pass-2' }, { reset: true });
    expect(result.status).toBe('reset');
    expect(await users().countDocuments()).toBe(1);
    expect((await users().findOne({ role: 'admin' }))!.email).toBe('new-boss@example.com');
  });

  it('keeps normal users untouched', async () => {
    await seedAdmin(db(), INPUT);
    await users().insertOne({ name: 'Asha', email: 'asha@example.com', passwordHash: 'keep-me', role: 'user' });
    await seedAdmin(db(), { ...INPUT, password: 'Brand-New-Pass-2' }, { reset: true });
    expect(await users().findOne({ email: 'asha@example.com' })).toMatchObject({ passwordHash: 'keep-me', role: 'user' });
  });

  it('fails clearly when there is no admin to reset', async () => {
    await expect(seedAdmin(db(), INPUT, { reset: true })).rejects.toThrow(/no admin to reset/i);
  });

  it('refuses an email that belongs to another user', async () => {
    await seedAdmin(db(), INPUT);
    await users().insertOne({ name: 'Asha', email: 'asha@example.com', passwordHash: 'x', role: 'user' });
    await expect(seedAdmin(db(), { email: 'asha@example.com', password: 'Brand-New-Pass-2' }, { reset: true })).rejects.toThrow(/belongs to another user/);
  });
});

describe('seedAdmin: input checks (nothing is written when they fail)', () => {
  it.each([
    [{ password: 'Boss-Pass-1' }, /ADMIN_EMAIL is not set/],
    [{ email: 'not-an-email', password: 'Boss-Pass-1' }, /valid email/],
    [{ email: 'boss@example.com', password: 'short' }, /at least 8 characters/],
    [{ email: 'boss@example.com' }, /at least 8 characters/],
    [{ email: 'boss@example.com', passwordHash: 'plain-text' }, /bcrypt hash/],
  ])('rejects %j', async (input, message) => {
    await expect(seedAdmin(db(), input)).rejects.toThrow(message);
    await expect(seedAdmin(db(), input)).rejects.toBeInstanceOf(SeedError);
    expect(await users().countDocuments()).toBe(0);
  });
});
