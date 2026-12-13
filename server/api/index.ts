import mongoose from 'mongoose';
import { createApp } from '../src/app';
import { config } from '../src/common/config';

/**
 * Vercel serverless entry point. Every request is rewritten here (see vercel.json).
 * The MongoDB connection is cached across warm invocations so we do not reconnect on every request.
 */
const app = createApp();
let connecting: Promise<typeof mongoose> | undefined;

function connect() {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose);
  connecting ??= mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 }).catch((err) => {
    connecting = undefined; // allow a retry on the next request
    throw err;
  });
  return connecting;
}

export default async function handler(req: unknown, res: unknown) {
  await connect();
  return (app as unknown as (req: unknown, res: unknown) => void)(req, res);
}
