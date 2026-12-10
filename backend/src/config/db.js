import mysql from 'mysql2/promise';
import { env } from './env.js';

let pool = null;

/**
 * Lazily initializes and returns the MySQL/MariaDB connection pool.
 * Returns null if database environment variables are not configured yet.
 */
export function getPool() {
  if (!env.isDbConfigured) {
    return null;
  }

  if (!pool) {
    pool = mysql.createPool({
      host: env.DB_HOST,
      port: env.DB_PORT,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME,
      connectionLimit: env.DB_CONNECTION_LIMIT,
      waitForConnections: true,
      queueLimit: 0,
      timezone: 'Z'
    });
  }

  return pool;
}

/**
 * Checks database connectivity without throwing unhandled rejections.
 */
export async function checkDatabaseHealth() {
  if (!env.isDbConfigured) {
    return {
      configured: false,
      connected: false,
      message: 'Database connection is not configured in environment variables'
    };
  }

  try {
    const activePool = getPool();
    const start = performance.now();
    const [[row]] = await activePool.query('SELECT DATABASE() AS db, VERSION() AS version');
    const latencyMs = Math.round(performance.now() - start);
    return {
      configured: true,
      connected: true,
      latencyMs,
      database: row?.db || null,
      version: row?.version || null
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      message: error.message
    };
  }
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
