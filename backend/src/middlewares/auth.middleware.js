import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';

/**
 * Creates a Bearer JWT authentication middleware with optional live account status check.
 */
export function createAuthenticateMiddleware({ jwtSecret = env.JWT_ACCESS_SECRET, findUserById } = {}) {
  return async (req, _res, next) => {
    if (!jwtSecret) {
      return next(
        new ApiError(500, 'AUTH_MISCONFIGURED', 'Authentication secret is not configured')
      );
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid authorization token'));
    }

    const token = authHeader.slice(7).trim();

    let payload;
    try {
      payload = verifyAccessToken(token, jwtSecret);
    } catch {
      return next(new ApiError(401, 'INVALID_TOKEN', 'Access token is invalid or expired'));
    }

    if (typeof findUserById === 'function') {
      try {
        const user = await findUserById(Number(payload.sub));
        if (!user || user.status !== 'ACTIVE') {
          return next(
            new ApiError(403, 'ACCOUNT_INACTIVE', 'Account is inactive or unavailable')
          );
        }
        req.user = {
          id: user.id,
          employeeId: user.employee_id,
          role: user.role_code,
          status: user.status
        };
      } catch (err) {
        return next(err);
      }
    } else {
      req.user = {
        id: Number(payload.sub),
        employeeId: payload.employeeId,
        role: payload.role
      };
    }

    return next();
  };
}

export const authenticate = createAuthenticateMiddleware();
