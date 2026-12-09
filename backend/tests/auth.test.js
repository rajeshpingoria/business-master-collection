import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { createAuthenticateMiddleware } from '../src/middlewares/auth.middleware.js';
import { authorizeRoles, ROLES } from '../src/middlewares/rbac.middleware.js';
import { createAuthService } from '../src/modules/auth/auth.service.js';

const TEST_JWT_SECRET = 'test-only-access-secret-minimum-32-chars-long-12345';

function createInMemoryRepository() {
  let nextUserId = 1;
  let nextTokenId = 1;
  const users = [];
  const refreshTokens = [];
  const auditLogs = [];

  return {
    users,
    refreshTokens,
    auditLogs,

    async seedUser({ employeeId, fullName, email, password, roleCode, roleName, status = 'ACTIVE' }) {
      const passwordHash = await bcrypt.hash(password, 8);
      const user = {
        id: nextUserId++,
        employee_id: employeeId,
        full_name: fullName,
        email,
        password_hash: passwordHash,
        role_code: roleCode,
        role_name: roleName,
        status,
        last_login_at: null
      };
      users.push(user);
      return user;
    },

    async findUserByIdentifier(identifier) {
      const lower = identifier.toLowerCase();
      return (
        users.find(
          (u) =>
            u.employee_id === identifier ||
            (u.email && u.email.toLowerCase() === lower)
        ) || null
      );
    },

    async findUserById(userId) {
      return users.find((u) => u.id === userId) || null;
    },

    async updateLastLogin(userId) {
      const user = users.find((u) => u.id === userId);
      if (user) user.last_login_at = new Date().toISOString();
    },

    async createRefreshToken({
      userId,
      tokenHash,
      familyId,
      isPersistent = false,
      expiresAt,
      createdIp,
      userAgent
    }) {
      refreshTokens.push({
        id: nextTokenId++,
        user_id: userId,
        token_hash: tokenHash,
        family_id: familyId,
        is_persistent: isPersistent,
        replaced_by_token_hash: null,
        expires_at: expiresAt,
        revoked_at: null,
        revoked_reason: null,
        created_ip: createdIp,
        user_agent: userAgent
      });
    },

    async findRefreshTokenByHash(tokenHash) {
      return refreshTokens.find((t) => t.token_hash === tokenHash) || null;
    },

    async rotateRefreshToken({ currentTokenId, nextToken }) {
      const existing = refreshTokens.find((t) => t.id === currentTokenId);
      if (!existing || existing.revoked_at !== null) {
        throw new Error('Token already rotated or revoked');
      }
      existing.revoked_at = new Date();
      existing.revoked_reason = 'ROTATED';
      existing.replaced_by_token_hash = nextToken.tokenHash;

      refreshTokens.push({
        id: nextTokenId++,
        user_id: nextToken.userId,
        token_hash: nextToken.tokenHash,
        family_id: nextToken.familyId,
        is_persistent: Boolean(nextToken.isPersistent),
        replaced_by_token_hash: null,
        expires_at: nextToken.expiresAt,
        revoked_at: null,
        revoked_reason: null,
        created_ip: nextToken.createdIp,
        user_agent: nextToken.userAgent
      });
    },

    async revokeRefreshTokenByHash(tokenHash, reason) {
      const token = refreshTokens.find((t) => t.token_hash === tokenHash && t.revoked_at === null);
      if (token) {
        token.revoked_at = new Date();
        token.revoked_reason = reason;
      }
    },

    async revokeTokenFamily(familyId, reason) {
      for (const token of refreshTokens) {
        if (token.family_id === familyId && token.revoked_at === null) {
          token.revoked_at = new Date();
          token.revoked_reason = reason;
        }
      }
    },

    async insertAuditLog(entry) {
      auditLogs.push({ ...entry, created_at: new Date().toISOString() });
    },

    async countSuperAdmins() {
      return users.filter((u) => u.role_code === 'SUPER_ADMIN').length;
    },

    async createSuperAdmin({ employeeId, fullName, email, passwordHash }) {
      if (users.some((u) => u.role_code === 'SUPER_ADMIN')) {
        const err = new Error('Super Admin exists');
        err.statusCode = 409;
        throw err;
      }
      const user = {
        id: nextUserId++,
        employee_id: employeeId,
        full_name: fullName,
        email,
        password_hash: passwordHash,
        role_code: 'SUPER_ADMIN',
        role_name: 'Super Administrator',
        status: 'ACTIVE',
        last_login_at: null
      };
      users.push(user);
      auditLogs.push({
        userId: user.id,
        identifierAttempted: employeeId,
        eventType: 'SUPER_ADMIN_INITIALIZED',
        status: 'SUCCESS'
      });
      return {
        id: user.id,
        employeeId: user.employee_id,
        fullName: user.full_name,
        email: user.email,
        role: user.role_code,
        status: user.status
      };
    }
  };
}

function parseSetCookies(setCookieHeaders) {
  const jar = {};
  for (const header of setCookieHeaders || []) {
    const [pair] = header.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      const key = pair.slice(0, eqIndex).trim();
      const value = pair.slice(eqIndex + 1).trim();
      jar[key] = value;
    }
  }
  return jar;
}

describe('Phase 2.1 Authentication & RBAC Suite', () => {
  let repository;
  let authService;
  let server;
  let baseUrl;

  before(async () => {
    repository = createInMemoryRepository();
    authService = createAuthService({
      repository,
      jwtSecret: TEST_JWT_SECRET,
      accessExpiresIn: '15m',
      refreshDays: 7,
      rememberMeDays: 30,
      saltRounds: 8
    });

    const authenticateMiddleware = createAuthenticateMiddleware({
      jwtSecret: TEST_JWT_SECRET,
      findUserById: (id) => repository.findUserById(id)
    });

    const app = createApp({
      authRouterOptions: {
        authService,
        authenticateMiddleware,
        loginLimiter: (_req, _res, next) => next()
      }
    });

    // Attach RBAC test route before error handlers aren't relevant — test via middleware directly too
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(async () => {
    repository.users.length = 0;
    repository.refreshTokens.length = 0;
    repository.auditLogs.length = 0;

    await repository.seedUser({
      employeeId: 'EMP001',
      fullName: 'Field Operator',
      email: 'field@pratap.example',
      password: 'Password@123',
      roleCode: ROLES.FIELD_EMPLOYEE,
      roleName: 'Field Employee',
      status: 'ACTIVE'
    });

    await repository.seedUser({
      employeeId: 'EMP002',
      fullName: 'Inactive User',
      email: 'inactive@pratap.example',
      password: 'Password@123',
      roleCode: ROLES.FIELD_EMPLOYEE,
      roleName: 'Field Employee',
      status: 'INACTIVE'
    });
  });

  async function fetchCsrfSession() {
    const res = await fetch(`${baseUrl}/api/v1/auth/csrf`);
    const body = await res.json();
    const cookies = parseSetCookies(res.headers.getSetCookie());
    return {
      csrfToken: body.data.csrfToken,
      csrfCookie: cookies.bmc_csrf_token
    };
  }

  it('logs in successfully with Employee ID, sets HttpOnly refresh cookie, and hides password_hash', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP001',
        password: 'Password@123',
        rememberMe: false
      })
    });

    const body = await res.json();
    const setCookies = res.headers.getSetCookie();
    const refreshCookieHeader = setCookies.find((c) => c.startsWith('bmc_refresh_token='));

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.ok(body.data.accessToken);
    assert.equal(body.data.user.employeeId, 'EMP001');
    assert.equal(body.data.user.password_hash, undefined);
    assert.ok(refreshCookieHeader.includes('HttpOnly'));
    assert.equal(repository.refreshTokens.length, 1);
    assert.equal(repository.auditLogs.at(-1).eventType, 'LOGIN_SUCCESS');
  });

  it('logs in successfully using corporate email (case-insensitive)', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'FIELD@PRATAP.EXAMPLE',
        password: 'Password@123'
      })
    });

    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.user.email, 'field@pratap.example');
  });

  it('returns identical generic error for invalid password and unknown Employee ID', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const badPassRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP001',
        password: 'WrongPassword@1'
      })
    });
    const badPassBody = await badPassRes.json();

    const unknownIdRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'NO_SUCH_USER',
        password: 'WrongPassword@1'
      })
    });
    const unknownIdBody = await unknownIdRes.json();

    assert.equal(badPassRes.status, 401);
    assert.equal(unknownIdRes.status, 401);
    assert.equal(badPassBody.error.code, unknownIdBody.error.code);
    assert.equal(badPassBody.error.message, unknownIdBody.error.message);
  });

  it('rejects inactive account login with 403 ACCOUNT_INACTIVE and logs event', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP002',
        password: 'Password@123'
      })
    });

    const body = await res.json();
    assert.equal(res.status, 403);
    assert.equal(body.error.code, 'ACCOUNT_INACTIVE');
    assert.equal(repository.auditLogs.at(-1).eventType, 'LOGIN_INACTIVE_ACCOUNT');
  });

  it('rotates refresh token and revokes token family upon reuse detection', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP001',
        password: 'Password@123'
      })
    });
    const loginCookies = parseSetCookies(loginRes.headers.getSetCookie());

    // First refresh succeeds and rotates token
    const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: `bmc_csrf_token=${loginCookies.bmc_csrf_token}; bmc_refresh_token=${loginCookies.bmc_refresh_token}`,
        'X-CSRF-Token': loginCookies.bmc_csrf_token
      }
    });
    const refreshBody = await refreshRes.json();
    const rotatedCookies = parseSetCookies(refreshRes.headers.getSetCookie());

    assert.equal(refreshRes.status, 200);
    assert.ok(refreshBody.data.accessToken);
    assert.notEqual(rotatedCookies.bmc_refresh_token, loginCookies.bmc_refresh_token);

    // Replaying old refresh token triggers reuse detection & revokes entire family
    const replayRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: `bmc_csrf_token=${rotatedCookies.bmc_csrf_token}; bmc_refresh_token=${loginCookies.bmc_refresh_token}`,
        'X-CSRF-Token': rotatedCookies.bmc_csrf_token
      }
    });
    const replayBody = await replayRes.json();
    assert.equal(replayRes.status, 401);
    assert.equal(replayBody.error.code, 'TOKEN_REUSE_DETECTED');
    assert.ok(repository.refreshTokens.every((t) => t.revoked_at !== null));
  });

  it('revokes refresh token on logout and clears cookie', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP001',
        password: 'Password@123'
      })
    });
    const loginCookies = parseSetCookies(loginRes.headers.getSetCookie());

    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: `bmc_csrf_token=${loginCookies.bmc_csrf_token}; bmc_refresh_token=${loginCookies.bmc_refresh_token}`,
        'X-CSRF-Token': loginCookies.bmc_csrf_token
      }
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(repository.refreshTokens[0].revoked_reason, 'LOGOUT');

    // Refresh using revoked token fails
    const postLogoutCookies = parseSetCookies(logoutRes.headers.getSetCookie());
    const refreshAfterLogout = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: `bmc_csrf_token=${postLogoutCookies.bmc_csrf_token}; bmc_refresh_token=${loginCookies.bmc_refresh_token}`,
        'X-CSRF-Token': postLogoutCookies.bmc_csrf_token
      }
    });
    assert.equal(refreshAfterLogout.status, 401);
  });

  it('blocks unauthorized API access, enforces CSRF, and enforces RBAC roles', async () => {
    // Missing Bearer token
    const unauthRes = await fetch(`${baseUrl}/api/v1/auth/me`);
    assert.equal(unauthRes.status, 401);

    // Missing CSRF token
    const csrfFailRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'EMP001', password: 'Password@123' })
    });
    const csrfFailBody = await csrfFailRes.json();
    assert.equal(csrfFailRes.status, 403);
    assert.equal(csrfFailBody.error.code, 'CSRF_INVALID');

    // RBAC middleware enforcement
    const rbacGuard = authorizeRoles(ROLES.SUPER_ADMIN, ROLES.MASTER_ADMIN);
    let capturedErr = null;
    rbacGuard({ user: { role: ROLES.FIELD_EMPLOYEE } }, {}, (err) => {
      capturedErr = err;
    });
    assert.equal(capturedErr.statusCode, 403);
    assert.equal(capturedErr.code, 'FORBIDDEN');
  });

  it('initializes Super Admin once and prevents duplicate initialization', async () => {
    const created = await authService.initializeSuperAdmin({
      employeeId: 'SA001',
      fullName: 'Chief Administrator',
      email: 'superadmin@pratap.example',
      password: 'Strong@Password123'
    });

    assert.equal(created.employeeId, 'SA001');
    assert.equal(created.role, 'SUPER_ADMIN');

    await assert.rejects(
      () =>
        authService.initializeSuperAdmin({
          employeeId: 'SA002',
          fullName: 'Duplicate Admin',
          email: 'dup@pratap.example',
          password: 'Strong@Password123'
        }),
      (err) => err.statusCode === 409 && err.code === 'SUPER_ADMIN_EXISTS'
    );
  });

  it('keeps Remember Me OFF as a non-persistent session cookie across login and multiple refreshes', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP001',
        password: 'Password@123',
        rememberMe: false
      })
    });

    const loginRefreshHeader = loginRes.headers
      .getSetCookie()
      .find((c) => c.startsWith('bmc_refresh_token='));
    assert.ok(loginRefreshHeader);
    assert.equal(/max-age=/i.test(loginRefreshHeader), false);
    assert.equal(/expires=/i.test(loginRefreshHeader), false);

    const originalExpiresAt = new Date(repository.refreshTokens[0].expires_at).getTime();
    let cookies = parseSetCookies(loginRes.headers.getSetCookie());

    for (let i = 0; i < 2; i += 1) {
      const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          Cookie: `bmc_csrf_token=${cookies.bmc_csrf_token}; bmc_refresh_token=${cookies.bmc_refresh_token}`,
          'X-CSRF-Token': cookies.bmc_csrf_token
        }
      });
      assert.equal(refreshRes.status, 200);
      const refreshHeader = refreshRes.headers
        .getSetCookie()
        .find((c) => c.startsWith('bmc_refresh_token='));
      assert.equal(/max-age=/i.test(refreshHeader), false);
      assert.equal(/expires=/i.test(refreshHeader), false);
      assert.equal(repository.refreshTokens.at(-1).is_persistent, false);
      assert.equal(
        new Date(repository.refreshTokens.at(-1).expires_at).getTime(),
        originalExpiresAt
      );
      cookies = parseSetCookies(refreshRes.headers.getSetCookie());
    }
  });

  it('preserves Remember Me ON 30-day persistence and original expiry across multiple refreshes', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP001',
        password: 'Password@123',
        rememberMe: true
      })
    });

    const loginRefreshHeader = loginRes.headers
      .getSetCookie()
      .find((c) => c.startsWith('bmc_refresh_token='));
    const loginMaxAgeMatch = loginRefreshHeader.match(/Max-Age=(\d+)/i);
    assert.ok(loginMaxAgeMatch);
    const loginMaxAgeSec = Number(loginMaxAgeMatch[1]);
    assert.ok(loginMaxAgeSec > 29 * 24 * 60 * 60 && loginMaxAgeSec <= 30 * 24 * 60 * 60);

    const originalExpiresAt = new Date(repository.refreshTokens[0].expires_at).getTime();
    let cookies = parseSetCookies(loginRes.headers.getSetCookie());

    // Simulate 5 days having passed by checking expiry preservation without resetting to 30 fresh days
    await new Promise((r) => setTimeout(r, 15));

    for (let i = 0; i < 2; i += 1) {
      const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          Cookie: `bmc_csrf_token=${cookies.bmc_csrf_token}; bmc_refresh_token=${cookies.bmc_refresh_token}`,
          'X-CSRF-Token': cookies.bmc_csrf_token
        }
      });
      assert.equal(refreshRes.status, 200);
      const refreshHeader = refreshRes.headers
        .getSetCookie()
        .find((c) => c.startsWith('bmc_refresh_token='));
      const rotatedMaxAgeMatch = refreshHeader.match(/Max-Age=(\d+)/i);
      assert.ok(rotatedMaxAgeMatch);
      assert.ok(Number(rotatedMaxAgeMatch[1]) <= loginMaxAgeSec);
      assert.equal(repository.refreshTokens.at(-1).is_persistent, true);
      assert.equal(
        new Date(repository.refreshTokens.at(-1).expires_at).getTime(),
        originalExpiresAt
      );
      cookies = parseSetCookies(refreshRes.headers.getSetCookie());
    }
  });

  it('rejects expired refresh tokens with 401 REFRESH_TOKEN_EXPIRED and revokes them', async () => {
    const { csrfToken, csrfCookie } = await fetchCsrfSession();

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `bmc_csrf_token=${csrfCookie}`,
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        identifier: 'EMP001',
        password: 'Password@123',
        rememberMe: true
      })
    });
    assert.equal(loginRes.status, 200);

    // Force expiry in the repository to simulate an expired 30-day session
    repository.refreshTokens[0].expires_at = new Date(Date.now() - 5000);
    const cookies = parseSetCookies(loginRes.headers.getSetCookie());

    const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: `bmc_csrf_token=${cookies.bmc_csrf_token}; bmc_refresh_token=${cookies.bmc_refresh_token}`,
        'X-CSRF-Token': cookies.bmc_csrf_token
      }
    });
    const body = await refreshRes.json();

    assert.equal(refreshRes.status, 401);
    assert.equal(body.error.code, 'REFRESH_TOKEN_EXPIRED');
    assert.equal(repository.refreshTokens[0].revoked_reason, 'EXPIRED');
  });
});
