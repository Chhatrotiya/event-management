/** Base class for errors that map cleanly to an HTTP response. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) { super(400, message, details); }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') { super(401, message); }
}
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') { super(403, message); }
}
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') { super(404, message); }
}
export class ConflictError extends AppError {
  constructor(message = 'Conflict') { super(409, message); }
}
