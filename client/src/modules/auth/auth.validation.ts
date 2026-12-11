export type FieldErrors = Partial<Record<string, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8; // mirrors the server rule

const emailError = (email: string) => {
  if (!email.trim()) return 'Email is required';
  return EMAIL_PATTERN.test(email.trim()) ? undefined : 'Enter a valid email address';
};

/** Quick client-side checks so obvious mistakes never reach the server. */
export function validateLogin({ email, password }: { email: string; password: string }): FieldErrors {
  return {
    ...(emailError(email) && { email: emailError(email) }),
    ...(!password && { password: 'Password is required' }),
  };
}

export function validateRegister({ name, email, password }: { name: string; email: string; password: string }): FieldErrors {
  return {
    ...(!name.trim() && { name: 'Name is required' }),
    ...(emailError(email) && { email: emailError(email) }),
    ...(password.length < MIN_PASSWORD_LENGTH && { password: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` }),
  };
}
