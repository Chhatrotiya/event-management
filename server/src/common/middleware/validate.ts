import { BadRequestError } from '../errors';
import { ZodType, z } from 'zod';
import { NextFunction, Request, Response } from 'express';

/** Parses data with a zod schema or throws a 400 "Validation failed" with per-field details. */
export function parseOrThrow<S extends ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    throw new BadRequestError('Validation failed', details);
  }
  return result.data;
}

/** Validates `req.body` and replaces it with the parsed (unknown keys stripped) data. */
export const validateBody = (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
  try {
    req.body = parseOrThrow(schema, req.body ?? {});
    next();
  } catch (err) {
    next(err);
  }
};
