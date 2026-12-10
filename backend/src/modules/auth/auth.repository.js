import { getPool } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';

function requirePool() {
  const pool = getPool();
  if (!pool) {
    throw new ApiError(503, 'DB_UNAVAILABLE', 'Database connection is not configured');
  }
  return pool;
}

export const authRepository = {
  async getCurrentDatabaseName() {
    const pool = requirePool();
    const [rows] = await pool.query('SELECT DATABASE() AS database_name');
    return rows[0]?.database_name || null;
  },

  async findUserByIdentifier(identifier) {
    const pool = requirePool();
    const [rows] = await pool.query(
      `SELECT u.id, u.employee_id, u.full_name, u.email, u.password_hash, u.status,
              u.last_login_at, r.code AS role_code, r.name AS role_name
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.employee_id = ? OR LOWER(u.email) = LOWER(?)
       LIMIT 1`,
      [identifier, identifier]
    );
    return rows[0] || null;
  },

  async findUserById(userId) {
    const pool = requirePool();
    const [rows] = await pool.query(
      `SELECT u.id, u.employee_id, u.full_name, u.email, u.status,
              u.last_login_at, r.code AS role_code, r.name AS role_name
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?
       LIMIT 1`,
      [userId]
    );
    return rows[0] || null;
  },

  async updateLastLogin(userId) {
    const pool = requirePool();
    await pool.query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', [userId]);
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
    const pool = requirePool();
    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, family_id, is_persistent, expires_at, created_ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        tokenHash,
        familyId,
        isPersistent ? 1 : 0,
        expiresAt,
        createdIp || null,
        userAgent || null
      ]
    );
  },

  async findRefreshTokenByHash(tokenHash) {
    const pool = requirePool();
    const [rows] = await pool.query(
      `SELECT id, user_id, token_hash, family_id, is_persistent, replaced_by_token_hash, expires_at, revoked_at, revoked_reason
       FROM refresh_tokens
       WHERE token_hash = ?
       LIMIT 1`,
      [tokenHash]
    );
    return rows[0] || null;
  },

  async rotateRefreshToken({ currentTokenId, nextToken }) {
    const pool = requirePool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [updateResult] = await conn.query(
        `UPDATE refresh_tokens
         SET revoked_at = CURRENT_TIMESTAMP,
             revoked_reason = 'ROTATED',
             replaced_by_token_hash = ?
         WHERE id = ? AND revoked_at IS NULL`,
        [nextToken.tokenHash, currentTokenId]
      );

      if (updateResult.affectedRows !== 1) {
        throw new ApiError(401, 'TOKEN_REUSE_DETECTED', 'Refresh token already rotated or revoked');
      }

      await conn.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, family_id, is_persistent, expires_at, created_ip, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          nextToken.userId,
          nextToken.tokenHash,
          nextToken.familyId,
          nextToken.isPersistent ? 1 : 0,
          nextToken.expiresAt,
          nextToken.createdIp || null,
          nextToken.userAgent || null
        ]
      );

      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  },

  async revokeRefreshTokenByHash(tokenHash, reason) {
    const pool = requirePool();
    await pool.query(
      `UPDATE refresh_tokens
       SET revoked_at = CURRENT_TIMESTAMP,
           revoked_reason = ?
       WHERE token_hash = ? AND revoked_at IS NULL`,
      [reason, tokenHash]
    );
  },

  async revokeTokenFamily(familyId, reason) {
    const pool = requirePool();
    await pool.query(
      `UPDATE refresh_tokens
       SET revoked_at = CURRENT_TIMESTAMP,
           revoked_reason = ?
       WHERE family_id = ? AND revoked_at IS NULL`,
      [reason, familyId]
    );
  },

  async insertAuditLog({
    userId = null,
    identifierAttempted = null,
    eventType,
    status,
    ipAddress = null,
    userAgent = null,
    metadata = null
  }) {
    const pool = requirePool();
    await pool.query(
      `INSERT INTO audit_logs (user_id, identifier_attempted, event_type, status, ip_address, user_agent, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        identifierAttempted,
        eventType,
        status,
        ipAddress,
        userAgent,
        metadata ? JSON.stringify(metadata) : null
      ]
    );
  },

  async countSuperAdmins() {
    const pool = requirePool();
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE r.code = 'SUPER_ADMIN'`
    );
    return Number(rows[0]?.total || 0);
  },

  async createSuperAdmin({ employeeId, fullName, email, passwordHash }) {
    const pool = requirePool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [existingAdmins] = await conn.query(
        `SELECT COUNT(*) AS total
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
         WHERE r.code = 'SUPER_ADMIN'
         FOR UPDATE`
      );

      if (Number(existingAdmins[0]?.total || 0) > 0) {
        throw new ApiError(409, 'SUPER_ADMIN_EXISTS', 'A Super Admin account already exists');
      }

      const [roleRows] = await conn.query(
        `SELECT id FROM roles WHERE code = 'SUPER_ADMIN' LIMIT 1`
      );
      if (!roleRows[0]) {
        throw new ApiError(500, 'ROLE_MISSING', 'SUPER_ADMIN role definition is missing');
      }

      const [insertResult] = await conn.query(
        `INSERT INTO users (employee_id, full_name, email, password_hash, role_id, status)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE')`,
        [employeeId, fullName, email, passwordHash, roleRows[0].id]
      );

      const newUserId = insertResult.insertId;

      await conn.query(
        `INSERT INTO audit_logs (user_id, identifier_attempted, event_type, status, metadata)
         VALUES (?, ?, 'SUPER_ADMIN_INITIALIZED', 'SUCCESS', ?)`,
        [newUserId, employeeId, JSON.stringify({ role: 'SUPER_ADMIN' })]
      );

      await conn.commit();
      return {
        id: newUserId,
        employeeId,
        fullName,
        email,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE'
      };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }
};
