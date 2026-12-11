import mongoose from 'mongoose';
import { createApp } from './app';
import { config } from './common/config';

/** Process entry point: connect to MongoDB, then start listening. */
async function main() {
  if (!config.jwtAccessSecret || !config.jwtRefreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set (see .env.example)');
  }
  await mongoose.connect(config.mongoUri);
  createApp().listen(config.port, () => console.log(`API listening on :${config.port}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

