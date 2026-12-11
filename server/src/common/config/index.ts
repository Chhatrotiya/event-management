import dotenv from 'dotenv';

dotenv.config({ quiet: true });

/** Central, typed application configuration read from environment variables. */
export const config = {
  env: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/event_management',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? '',
  /** Access tokens live 2 hours; refresh tokens live 7 days. */
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '2h',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
};


