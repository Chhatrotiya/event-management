import { Schema, model } from 'mongoose';

/**
 * One document per issued refresh token. Only a SHA-256 hash of the token is kept, so a
 * database leak cannot be replayed. `familyId` links every token descended from one login,
 * letting us revoke the whole chain if a rotated token is reused.
 */
const refreshTokenSchema = new Schema(
  {
    // A user id, or 'env-admin' for the .env-defined administrator (who has no database record).
    userId: { type: String, required: true, index: true },
    jti: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// MongoDB removes expired tokens automatically.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshTokenModel = model('RefreshToken', refreshTokenSchema);
