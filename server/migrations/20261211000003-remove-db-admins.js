/**
 * Superseded. This migration used to delete every admin user because the admin lived only in .env.
 * The admin is now a normal database user created with `npm run db:seed-admin`, so deleting admins
 * would be harmful (for example when migrations are re-applied to a database that already has one).
 * The file is kept, as a no-op, so migration history stays consistent for databases that already
 * applied it.
 */
module.exports = {
  async up() {},
  async down() {},
};
