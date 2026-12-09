import { ApiError } from '../utils/ApiError.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'Invalid request payload',
          parsed.error.flatten().fieldErrors
        )
      );
    }

    req.body = parsed.data;
    return next();
  };
}
