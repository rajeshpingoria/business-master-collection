import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Verifies Bearer JWT access tokens and attaches decoded user context to req.user.
 * Used by protected routes in Phase 2+.
 */
export function authenticate(req, _res, next) {
  if (!env.JWT_ACCESS_SECRET) {
    return next(
      new ApiError(500, 'AUTH_MISCONFIGURED', 'Authentication secret is not configured')
    );
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid authorization token'));
  }

  const token = authHeader.slice(7).trim();

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    req.user = payload;
    return next();
  } catch {
    return next(new ApiError(401, 'INVALID_TOKEN', 'Access token is invalid or expired'));
  }
}
