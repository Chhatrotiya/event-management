import { ApiError } from '@/common/api/http';

/** A message that is safe to show to the user for any thrown value. */
export const errorMessage = (err: unknown): string =>
  err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
