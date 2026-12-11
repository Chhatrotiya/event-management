import { HydratedDocument, InferSchemaType, Schema, model } from 'mongoose';

export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    // Stored lowercase so uniqueness is case-insensitive.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    // Self-registration only ever creates 'user'. The admin is created with `npm run db:seed-admin`.
    role: { type: String, enum: USER_ROLES, default: 'user', required: true },
  },
  { timestamps: true },
);

export type User = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocument<User>;
export const UserModel = model<User>('User', userSchema);
