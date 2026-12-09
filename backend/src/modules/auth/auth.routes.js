import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env.js';
import { createAuthenticateMiddleware } from '../../middlewares/auth.middleware.js';
import { verifyCsrf } from '../../middlewares/csrf.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { createAuthController } from './auth.controller.js';
import { authRepository } from './auth.repository.js';
import { authService as defaultAuthService } from './auth.service.js';
import { loginSchema } from './auth.validation.js';

export function createLoginRateLimiter() {
  return rateLimit({
    windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
    max: env.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test' && process.env.ENABLE_TEST_RATE_LIMIT !== 'true',
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many login attempts. Please try again later.'
      }
    }
  });
}

export function createAuthRouter({
  authService = defaultAuthService,
  authenticateMiddleware = createAuthenticateMiddleware({
    findUserById: (id) => authRepository.findUserById(id)
  }),
  loginLimiter = createLoginRateLimiter(),
  csrfMiddleware = verifyCsrf
} = {}) {
  const router = Router();
  const controller = createAuthController(authService);

  router.get('/csrf', controller.issueCsrf);
  router.post('/login', loginLimiter, csrfMiddleware, validateBody(loginSchema), controller.login);
  router.post('/refresh', csrfMiddleware, controller.refresh);
  router.post('/logout', csrfMiddleware, controller.logout);
  router.get('/me', authenticateMiddleware, controller.me);

  return router;
}
