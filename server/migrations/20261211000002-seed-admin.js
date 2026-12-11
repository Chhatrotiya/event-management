/**
 * Seeds the first admin account from environment variables, because the public register
 * endpoint can only ever create regular users. Credentials are never stored in the repo:
 * set ADMIN_EMAIL, ADMIN_PASSWORD (and optionally ADMIN_NAME) in server/.env.
 * If they are not set this migration does nothing. It never overwrites an existing user.
 */
const bcrypt = require('bcryptjs');

const MIN_PASSWORD_LENGTH = 8;

module.exports = {
  async up(db) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!email || !password) {
      console.log('seed-admin: ADMIN_EMAIL / ADMIN_PASSWORD not set, skipping');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const users = db.collection('users');
    if (await users.findOne({ email })) {
      console.log(`seed-admin: ${email} already exists, leaving it untouched`);
      return;
    }

    const now = new Date();
    await users.insertOne({
      name: process.env.ADMIN_NAME || 'Administrator',
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'admin',
      createdAt: now,
      updatedAt: now,
    });
  },

  async down(db) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (!email) return;
    await db.collection('users').deleteOne({ email, role: 'admin' });
  },
};
