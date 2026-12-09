import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export function generateRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashRefreshToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function signAccessToken(user, secret, expiresIn = '15m') {
  if (!secret) {
    throw new Error('JWT access secret is not configured');
  }

  return jwt.sign(
    {
      sub: String(user.id),
      employeeId: user.employee_id,
      role: user.role_code
    },
    secret,
    {
      algorithm: 'HS256',
      expiresIn,
      jwtid: crypto.randomUUID()
    }
  );
}

export function verifyAccessToken(token, secret) {
  return jwt.verify(token, secret, { algorithms: ['HS256'] });
}
