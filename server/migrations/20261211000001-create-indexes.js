/**
 * Creates the indexes the application relies on. They match what the Mongoose models declare,
 * so running this (or starting the app) in either order is safe. The unique indexes are the
 * real guarantee behind "one account per email" and "one event per code".
 */
const INDEXES = [
  ['users', { email: 1 }, { unique: true }],
  ['events', { code: 1 }, { unique: true }],
  ['events', { date: 1 }, {}],
  ['bookings', { userId: 1 }, {}],
  ['bookings', { eventId: 1 }, {}],
  ['refreshtokens', { jti: 1 }, { unique: true }],
  ['refreshtokens', { userId: 1 }, {}],
  ['refreshtokens', { familyId: 1 }, {}],
  // TTL index: MongoDB deletes a refresh token document once it has expired.
  ['refreshtokens', { expiresAt: 1 }, { expireAfterSeconds: 0 }],
];

module.exports = {
  async up(db) {
    for (const [collection, keys, options] of INDEXES) {
      await db.collection(collection).createIndex(keys, options);
    }
  },

  async down(db) {
    for (const collection of new Set(INDEXES.map(([name]) => name))) {
      const exists = (await db.listCollections({ name: collection }).toArray()).length > 0;
      if (exists) await db.collection(collection).dropIndexes(); // keeps the default _id index
    }
  },
};
