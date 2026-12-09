import { ApiError } from '../utils/ApiError.js';
import { sendError } from '../utils/ApiResponse.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details
    });
  }

  logger.error(
    {
      err: { message: err.message, stack: env.NODE_ENV === 'development' ? err.stack : undefined },
      method: req.method,
      path: req.originalUrl
    },
    'Unhandled request error'
  );

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message
  });
}
