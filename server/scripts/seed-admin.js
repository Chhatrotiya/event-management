/**
 * Creates the administrator as an ordinary user row (role "admin"). After this runs the admin signs in,
 * books tickets and refreshes tokens exactly like everyone else: nothing is read from .env at login.
 *
 *   npm run db:seed-admin                    create the admin if there is none (safe to run again)
 *   npm run db:seed-admin -- --reset         lost password or email: replace the admin's credentials
 *
 * Settings, read from server/.env only while this script runs:
 *   ADMIN_EMAIL       required
 *   ADMIN_NAME        optional (default "Administrator")
 *   ADMIN_PASSWORD    optional; ADMIN_PASSWORD_HASH (bcrypt) is accepted too. If neither is set the
 *                     script asks for the password with hidden input, so it never has to sit in a file.
 * Once the admin exists you can delete the ADMIN_* lines from .env.
 */
const bcrypt = require('bcryptjs');

const MIN_PASSWORD_LENGTH = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
const BCRYPT_ROUNDS = 12;

/** Raised for problems the person running the script can fix; the message is printed as-is. */
class SeedError extends Error {}

function normalise({ email, name, password, passwordHash }) {
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  if (!cleanEmail) throw new SeedError('ADMIN_EMAIL is not set (put it in server/.env).');
  if (!EMAIL.test(cleanEmail)) throw new SeedError('ADMIN_EMAIL must be a valid email address.');
  const hash = String(passwordHash ?? '').trim();
  if (hash) {
    if (!BCRYPT_HASH.test(hash)) throw new SeedError('ADMIN_PASSWORD_HASH must be a bcrypt hash (see "npm run hash-password").');
    return { email: cleanEmail, name: String(name ?? '').trim() || 'Administrator', passwordHash: hash };
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new SeedError(`The admin password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  return { email: cleanEmail, name: String(name ?? '').trim() || 'Administrator', passwordHash: bcrypt.hashSync(password, BCRYPT_ROUNDS) };
}

/**
 * Seeds or resets the admin using a native MongoDB `db`. Returns what happened:
 * "created", "exists" (an admin was already there, nothing changed) or "reset".
 */
async function seedAdmin(db, input, { reset = false } = {}) {
  const wanted = normalise(input);
  const users = db.collection('users');
  const now = new Date();
  const admins = await users.find({ role: 'admin' }).toArray();

  if (!reset) {
    if (admins.length > 0) return { status: 'exists', email: admins[0].email };
    if (await users.findOne({ email: wanted.email })) {
      throw new SeedError(`${wanted.email} is already registered as a normal user. Choose another ADMIN_EMAIL.`);
    }
    await users.insertOne({ name: wanted.name, email: wanted.email, passwordHash: wanted.passwordHash, role: 'admin', createdAt: now, updatedAt: now });
    return { status: 'created', email: wanted.email };
  }

  // Reset: find the admin to change. Prefer the one with ADMIN_EMAIL; otherwise there must be exactly one.
  const target = admins.find((a) => a.email === wanted.email) ?? (admins.length === 1 ? admins[0] : null);
  if (!target) {
    throw new SeedError(admins.length === 0 ? 'There is no admin to reset. Run without --reset to create one.' : 'There are several admins; set ADMIN_EMAIL to the one to reset.');
  }
  const clash = await users.findOne({ email: wanted.email, _id: { $ne: target._id } });
  if (clash) throw new SeedError(`${wanted.email} belongs to another user. Choose another ADMIN_EMAIL.`);

  await users.updateOne({ _id: target._id }, { $set: { email: wanted.email, name: wanted.name, passwordHash: wanted.passwordHash, updatedAt: now } });
  // Sign the admin out everywhere: refresh tokens of the old credentials must stop working.
  await db.collection('refreshtokens').deleteMany({ userId: { $in: [target._id, String(target._id)] } });
  return { status: 'reset', email: wanted.email };
}

function readHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    let value = '';
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    stdin.on('data', function onData(chunk) {
      for (const c of chunk) {
        if (c === '\r' || c === '\n' || c === '\u0004') {
          if (stdin.isTTY) stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          return resolve(value);
        }
        if (c === '\u0003') process.exit(1);
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1);
        else value += c;
      }
    });
  });
}

async function main() {
  require('dotenv').config({ quiet: true });
  const mongoose = require('mongoose');
  const reset = process.argv.includes('--reset');

  let password = process.env.ADMIN_PASSWORD;
  if (!process.env.ADMIN_PASSWORD_HASH && !password) password = await readHidden(reset ? 'New admin password: ' : 'Admin password: ');
  const input = { email: process.env.ADMIN_EMAIL, name: process.env.ADMIN_NAME, password, passwordHash: process.env.ADMIN_PASSWORD_HASH };

  normalise(input); // fail fast, before touching the database
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/event_management');
  try {
    const result = await seedAdmin(mongoose.connection.db, input, { reset });
    if (result.status === 'created') console.log(`Admin created: ${result.email}`);
    else if (result.status === 'reset') console.log(`Admin credentials reset for ${result.email}. All of its sessions were signed out.`);
    else console.log(`An admin already exists (${result.email}); nothing changed. Use "npm run db:seed-admin -- --reset" to replace its credentials.`);
  } finally {
    await mongoose.disconnect();
  }
}

module.exports = { seedAdmin, SeedError };

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof SeedError ? err.message : err);
    process.exit(1);
  });
}
