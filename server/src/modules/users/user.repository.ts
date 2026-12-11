import { UserDocument, UserModel, UserRole } from './user.model';

/** Public shape of a user; never includes the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export const toPublicUser = (user: UserDocument): PublicUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
});

/** Data access for users, kept separate so services do not depend on Mongoose queries. */
export const userRepository = {
  create: (data: { name: string; email: string; passwordHash: string; role?: UserRole }) =>
    UserModel.create(data),
  findByEmail: (email: string) => UserModel.findOne({ email: email.toLowerCase().trim() }),
  findById: (id: string) => UserModel.findById(id),
};
