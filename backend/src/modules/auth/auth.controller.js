import { env } from '../../config/env.js';
import { setCsrfCookie } from '../../middlewares/csrf.middleware.js';
import { sendSuccess } from '../../utils/ApiResponse.js';

export const REFRESH_COOKIE_NAME = 'bmc_refresh_token';

function buildRefreshCookieOptions(maxAgeMs = null, persistent = false) {
  const options = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAMESITE,
    path: '/api/v1/auth'
  };

  if (persistent && Number.isFinite(maxAgeMs) && maxAgeMs > 0) {
    options.maxAge = maxAgeMs;
  }

  return options;
}

function getClientMeta(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent')?.slice(0, 512) || null
  };
}

export function createAuthController(authService) {
  return {
    issueCsrf(_req, res) {
      const csrfToken = setCsrfCookie(res);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'CSRF token issued',
        data: { csrfToken }
      });
    },

    async login(req, res, next) {
      try {
        const meta = getClientMeta(req);
        const result = await authService.login({
          ...req.body,
          ...meta
        });

        res.cookie(
          REFRESH_COOKIE_NAME,
          result.refreshToken,
          buildRefreshCookieOptions(result.refreshMaxAgeMs, result.rememberMe)
        );
        setCsrfCookie(res);

        return sendSuccess(res, {
          statusCode: 200,
          message: 'Authentication successful',
          data: {
            accessToken: result.accessToken,
            user: result.user
          }
        });
      } catch (error) {
        return next(error);
      }
    },

    async refresh(req, res, next) {
      try {
        const meta = getClientMeta(req);
        const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
        const result = await authService.refreshSession({
          rawRefreshToken,
          ...meta
        });

        res.cookie(
          REFRESH_COOKIE_NAME,
          result.refreshToken,
          buildRefreshCookieOptions(result.refreshMaxAgeMs, result.rememberMe)
        );
        setCsrfCookie(res);

        return sendSuccess(res, {
          statusCode: 200,
          message: 'Session refreshed',
          data: {
            accessToken: result.accessToken,
            user: result.user
          }
        });
      } catch (error) {
        res.clearCookie(REFRESH_COOKIE_NAME, buildRefreshCookieOptions());
        return next(error);
      }
    },

    async logout(req, res, next) {
      try {
        const meta = getClientMeta(req);
        const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
        await authService.logout({ rawRefreshToken, ...meta });

        res.clearCookie(REFRESH_COOKIE_NAME, buildRefreshCookieOptions());
        setCsrfCookie(res);

        return sendSuccess(res, {
          statusCode: 200,
          message: 'Logged out successfully',
          data: null
        });
      } catch (error) {
        return next(error);
      }
    },

    async me(req, res, next) {
      try {
        const user = await authService.getProfile(req.user.id);
        return sendSuccess(res, {
          statusCode: 200,
          message: 'User profile retrieved',
          data: { user }
        });
      } catch (error) {
        return next(error);
      }
    }
  };
}
