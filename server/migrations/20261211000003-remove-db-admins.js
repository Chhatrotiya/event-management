/**
 * The administrator now lives only in server/.env (ADMIN_EMAIL + ADMIN_PASSWORD or
 * ADMIN_PASSWORD_HASH) and is checked on every login; there is no admin record in the database.
 * Earlier versions seeded one, and that stale record kept an old password alive. This removes any
 * such admin users (and their refresh tokens) so only the credentials in .env can sign in.
 */
module.exports = {
  async up(db) {
    const admins = await db.collection('users').find({ role: 'admin' }, { projection: { _id: 1 } }).toArray();
    if (admins.length === 0) return;
    const ids = admins.map((a) => a._id);
    await db.collection('refreshtokens').deleteMany({ userId: { $in: [...ids, ...ids.map(String)] } });
    await db.collection('users').deleteMany({ _id: { $in: ids } });
  },

  // Deleted credentials are intentionally not restored.
  async down() {},
};
