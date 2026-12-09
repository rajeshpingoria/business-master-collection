import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateRefreshToken, hashRefreshToken, signAccessToken } from '../../utils/tokens.js';
import { authRepository } from './auth.repository.js';

// Precomputed bcrypt hash used for constant-time resistance when identifier does not exist
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8hO2e3C7qF8sF6H9xG8p7fQvT4d9S2';

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    employeeId: user.employee_id,
    fullName: user.full_name,
    email: user.email,
    role: user.role_code,
    roleName: user.role_name,
    status: user.status,
    lastLoginAt: user.last_login_at || null
  };
}

export function createAuthService({
  repository = authRepository,
  jwtSecret = env.JWT_ACCESS_SECRET,
  accessExpiresIn = env.JWT_ACCESS_EXPIRES_IN,
  refreshDays = env.JWT_REFRESH_DAYS,
  rememberMeDays = env.JWT_REFRESH_REMEMBER_ME_DAYS,
  saltRounds = env.BCRYPT_SALT_ROUNDS
} = {}) {
  async function safeAudit(payload) {
    try {
      await repository.insertAuditLog(payload);
    } catch {
      // Audit failures should not mask security responses; operational logs capture DB issues
    }
  }

  return {
    async login({ identifier, password, rememberMe = false, ipAddress = null, userAgent = null }) {
      const normalizedIdentifier = String(identifier).trim();
      const user = await repository.findUserByIdentifier(normalizedIdentifier);

      if (!user) {
        await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
        await safeAudit({
          userId: null,
          identifierAttempted: normalizedIdentifier,
          eventType: 'LOGIN_FAILED',
          status: 'FAILURE',
          ipAddress,
          userAgent,
          metadata: { reason: 'INVALID_CREDENTIALS' }
        });
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
      }

      const passwordMatches = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatches) {
        await safeAudit({
          userId: user.id,
          identifierAttempted: normalizedIdentifier,
          eventType: 'LOGIN_FAILED',
          status: 'FAILURE',
          ipAddress,
          userAgent,
          metadata: { reason: 'INVALID_CREDENTIALS' }
        });
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
      }

      if (user.status !== 'ACTIVE') {
        await safeAudit({
          userId: user.id,
          identifierAttempted: normalizedIdentifier,
          eventType: 'LOGIN_INACTIVE_ACCOUNT',
          status: 'FAILURE',
          ipAddress,
          userAgent,
          metadata: { accountStatus: user.status }
        });
        throw new ApiError(
          403,
          'ACCOUNT_INACTIVE',
          'Account is inactive. Please contact your administrator.'
        );
      }

      const accessToken = signAccessToken(user, jwtSecret, accessExpiresIn);
      const rawRefreshToken = generateRefreshToken();
      const tokenHash = hashRefreshToken(rawRefreshToken);
      const familyId = crypto.randomUUID();
      const isPersistent = Boolean(rememberMe);
      const ttlDays = isPersistent ? rememberMeDays : refreshDays;
      const maxAgeMs = ttlDays * 24 * 60 * 60 * 1000;
      const expiresAt = new Date(Date.now() + maxAgeMs);

      await repository.createRefreshToken({
        userId: user.id,
        tokenHash,
        familyId,
        isPersistent,
        expiresAt,
        createdIp: ipAddress,
        userAgent
      });

      await repository.updateLastLogin(user.id);
      await safeAudit({
        userId: user.id,
        identifierAttempted: normalizedIdentifier,
        eventType: 'LOGIN_SUCCESS',
        status: 'SUCCESS',
        ipAddress,
        userAgent,
        metadata: { role: user.role_code, rememberMe: isPersistent }
      });

      return {
        accessToken,
        refreshToken: rawRefreshToken,
        refreshMaxAgeMs: isPersistent ? maxAgeMs : null,
        rememberMe: isPersistent,
        user: sanitizeUser(user)
      };
    },

    async refreshSession({ rawRefreshToken, ipAddress = null, userAgent = null }) {
      if (!rawRefreshToken) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Refresh token is required');
      }

      const tokenHash = hashRefreshToken(rawRefreshToken);
      const tokenRecord = await repository.findRefreshTokenByHash(tokenHash);

      if (!tokenRecord) {
        throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session is invalid');
      }

      if (tokenRecord.revoked_at !== null) {
        await repository.revokeTokenFamily(tokenRecord.family_id, 'TOKEN_REUSE_DETECTED');
        await safeAudit({
          userId: tokenRecord.user_id,
          eventType: 'TOKEN_REUSE_DETECTED',
          status: 'FAILURE',
          ipAddress,
          userAgent,
          metadata: { familyId: tokenRecord.family_id }
        });
        throw new ApiError(
          401,
          'TOKEN_REUSE_DETECTED',
          'Refresh token reuse detected. Session revoked.'
        );
      }

      const originalExpiresAt = new Date(tokenRecord.expires_at);
      const remainingMs = originalExpiresAt.getTime() - Date.now();
      if (remainingMs <= 0) {
        await repository.revokeRefreshTokenByHash(tokenHash, 'EXPIRED');
        throw new ApiError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh session has expired');
      }

      const user = await repository.findUserById(tokenRecord.user_id);
      if (!user || user.status !== 'ACTIVE') {
        await repository.revokeTokenFamily(tokenRecord.family_id, 'ACCOUNT_INACTIVE');
        throw new ApiError(
          403,
          'ACCOUNT_INACTIVE',
          'Account is inactive. Please contact your administrator.'
        );
      }

      const isPersistent = Boolean(tokenRecord.is_persistent);
      const nextRawRefreshToken = generateRefreshToken();
      const nextTokenHash = hashRefreshToken(nextRawRefreshToken);

      await repository.rotateRefreshToken({
        currentTokenId: tokenRecord.id,
        nextToken: {
          userId: user.id,
          tokenHash: nextTokenHash,
          familyId: tokenRecord.family_id,
          isPersistent,
          expiresAt: originalExpiresAt,
          createdIp: ipAddress,
          userAgent
        }
      });

      const accessToken = signAccessToken(user, jwtSecret, accessExpiresIn);

      await safeAudit({
        userId: user.id,
        eventType: 'TOKEN_REFRESHED',
        status: 'SUCCESS',
        ipAddress,
        userAgent,
        metadata: { familyId: tokenRecord.family_id, rememberMe: isPersistent }
      });

      return {
        accessToken,
        refreshToken: nextRawRefreshToken,
        refreshMaxAgeMs: isPersistent ? remainingMs : null,
        rememberMe: isPersistent,
        user: sanitizeUser(user)
      };
    },

    async logout({ rawRefreshToken, ipAddress = null, userAgent = null }) {
      if (!rawRefreshToken) {
        return;
      }

      const tokenHash = hashRefreshToken(rawRefreshToken);
      const tokenRecord = await repository.findRefreshTokenByHash(tokenHash);
      await repository.revokeRefreshTokenByHash(tokenHash, 'LOGOUT');

      await safeAudit({
        userId: tokenRecord?.user_id || null,
        eventType: 'LOGOUT',
        status: 'SUCCESS',
        ipAddress,
        userAgent
      });
    },

    async getProfile(userId) {
      const user = await repository.findUserById(userId);
      if (!user || user.status !== 'ACTIVE') {
        throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Account is inactive or unavailable');
      }
      return sanitizeUser(user);
    },

    async initializeSuperAdmin({ employeeId, fullName, email, password }) {
      const existingCount = await repository.countSuperAdmins();
      if (existingCount > 0) {
        throw new ApiError(409, 'SUPER_ADMIN_EXISTS', 'A Super Admin account already exists');
      }

      const passwordHash = await bcrypt.hash(password, saltRounds);
      return repository.createSuperAdmin({
        employeeId: employeeId.trim(),
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        passwordHash
      });
    }
  };
}

export const authService = createAuthService();
