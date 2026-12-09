import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import rateLimit from 'express-rate-limit';
import { createApp } from '../src/app.js';
import { parseEnv, parseTrustProxyValue } from '../src/config/env.js';
import { createAuthService } from '../src/modules/auth/auth.service.js';

describe('Defect 3 Security Config & Proxy Hardening', () => {
  it('rejects SameSite=none when COOKIE_SECURE=false outside production', () => {
    assert.throws(
      () =>
        parseEnv({
          NODE_ENV: 'development',
          COOKIE_SECURE: 'false',
          COOKIE_SAMESITE: 'none'
        }),
      /COOKIE_SAMESITE=none requires COOKIE_SECURE=true/
    );
  });

  it('allows SameSite=none when COOKIE_SECURE=true or NODE_ENV=production', () => {
    const devEnv = parseEnv({
      NODE_ENV: 'development',
      COOKIE_SECURE: 'true',
      COOKIE_SAMESITE: 'none'
    });
    assert.equal(devEnv.cookieSecure, true);
    assert.equal(devEnv.COOKIE_SAMESITE, 'none');

    const prodEnv = parseEnv({
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'prod-secret-minimum-32-characters-long-12345',
      COOKIE_SECURE: 'false',
      COOKIE_SAMESITE: 'none'
    });
    assert.equal(prodEnv.cookieSecure, true);
  });

  it('rejects blind proxy trust ("true" or "*") and accepts explicit safe proxy rules', () => {
    assert.throws(() => parseTrustProxyValue('true'), /cannot be "true" or "\*"/);
    assert.throws(() => parseTrustProxyValue('*'), /cannot be "true" or "\*"/);
    assert.throws(() => parseTrustProxyValue('0'), /between 1 and 5/);

    assert.equal(parseTrustProxyValue('false'), false);
    assert.equal(parseTrustProxyValue('1'), 1);
    assert.equal(parseTrustProxyValue('loopback'), 'loopback');
    assert.deepEqual(parseTrustProxyValue('127.0.0.1, 10.0.0.0/8'), ['127.0.0.1', '10.0.0.0/8']);
  });

  it('uses configured trustProxy hop count for login rate limiting client IP detection', async () => {
    const stubRepo = {
      async findUserByIdentifier() {
        return null;
      },
      async insertAuditLog() {}
    };
    const authService = createAuthService({
      repository: stubRepo,
      jwtSecret: 'test-proxy-secret-minimum-32-chars-long-12345'
    });

    const app = createApp({
      trustProxy: 1,
      authRouterOptions: {
        authService,
        loginLimiter: rateLimit({
          windowMs: 60000,
          max: 1,
          standardHeaders: true,
          legacyHeaders: false,
          message: {
            success: false,
            error: { code: 'RATE_LIMITED', message: 'Too many login attempts.' }
          }
        })
      }
    });

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const csrfRes = await fetch(`${baseUrl}/api/v1/auth/csrf`);
      const csrfBody = await csrfRes.json();
      const csrfCookie = csrfRes.headers
        .getSetCookie()
        .find((c) => c.startsWith('bmc_csrf_token='))
        .split(';')[0]
        .split('=')[1];

      const attempt = (clientIp) =>
        fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': clientIp,
            Cookie: `bmc_csrf_token=${csrfCookie}`,
            'X-CSRF-Token': csrfBody.data.csrfToken
          },
          body: JSON.stringify({ identifier: 'EMP999', password: 'WrongPassword@1' })
        });

      // First IP hits max=1 -> 401 then 429
      const ip1First = await attempt('203.0.113.10');
      assert.equal(ip1First.status, 401);

      const ip1Second = await attempt('203.0.113.10');
      assert.equal(ip1Second.status, 429);

      // Different forwarded client IP gets its own rate-limit bucket
      const ip2First = await attempt('203.0.113.20');
      assert.equal(ip2First.status, 401);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
