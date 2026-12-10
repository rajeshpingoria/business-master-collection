import dotenv from 'dotenv';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const TRUSTED_PROXY_KEYWORDS = new Set(['loopback', 'linklocal', 'uniquelocal']);

function isValidIpOrCidr(entry) {
  const [ipPart, prefixPart] = entry.split('/');
  const ipVersion = net.isIP(ipPart);
  if (ipVersion === 0) return false;
  if (prefixPart === undefined) return true;
  if (!/^\d+$/.test(prefixPart)) return false;
  const prefix = Number(prefixPart);
  return ipVersion === 4 ? prefix >= 0 && prefix <= 32 : prefix >= 0 && prefix <= 128;
}

export function parseTrustProxyValue(rawValue) {
  const trimmed = String(rawValue ?? 'false').trim();
  const lower = trimmed.toLowerCase();

  if (lower === 'false' || lower === '') {
    return false;
  }

  // Never allow blind trust (`true` or `*`), which permits X-Forwarded-For spoofing
  if (lower === 'true' || lower === '*') {
    throw new Error(
      'TRUST_PROXY cannot be "true" or "*". Specify "false", a hop count (1-5), a subnet keyword (loopback, linklocal, uniquelocal), or explicit proxy IP/CIDR list.'
    );
  }

  if (TRUSTED_PROXY_KEYWORDS.has(lower)) {
    return lower;
  }

  if (/^\d+$/.test(trimmed)) {
    const hops = Number(trimmed);
    if (hops >= 1 && hops <= 5) {
      return hops;
    }
    throw new Error('TRUST_PROXY hop count must be between 1 and 5.');
  }

  const entries = trimmed
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (entries.length > 0 && entries.every(isValidIpOrCidr)) {
    return entries.length === 1 ? entries[0] : entries;
  }

  throw new Error(`Invalid TRUST_PROXY value: "${trimmed}"`);
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    APP_NAME: z.string().min(1).default('Business Master Collection API'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    TRUST_PROXY: z.string().optional().default('false'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
    LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),

    DB_HOST: z.string().optional().default(''),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
    DB_USER: z.string().optional().default(''),
    DB_PASSWORD: z.string().optional().default(''),
    DB_NAME: z.string().optional().default(''),
    DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(100).default(10),

    JWT_ACCESS_SECRET: z.string().optional().default(''),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    JWT_REFRESH_REMEMBER_ME_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(8).max(15).default(12),

    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
    COOKIE_SAMESITE: z.enum(['strict', 'lax', 'none']).default('lax')
  })
  .superRefine((data, ctx) => {
    try {
      parseTrustProxyValue(data.TRUST_PROXY);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['TRUST_PROXY'],
        message: err.message
      });
    }

    const effectiveCookieSecure =
      data.NODE_ENV === 'production' ? true : Boolean(data.COOKIE_SECURE);
    if (data.COOKIE_SAMESITE === 'none' && !effectiveCookieSecure) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SAMESITE'],
        message: 'COOKIE_SAMESITE=none requires COOKIE_SECURE=true (or NODE_ENV=production).'
      });
    }

    if (data.NODE_ENV === 'production' && data.JWT_ACCESS_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be at least 32 characters in production.'
      });
    }
  });

export function parseEnv(rawEnv = process.env) {
  const normalizedRawEnv = {
    ...rawEnv,
    JWT_ACCESS_SECRET: rawEnv.JWT_ACCESS_SECRET || rawEnv.JWT_SECRET || '',
    JWT_ACCESS_EXPIRES_IN: rawEnv.JWT_ACCESS_EXPIRES_IN || rawEnv.JWT_ACCESS_TTL || '15m'
  };

  const parsed = envSchema.safeParse(normalizedRawEnv);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const error = new Error(`Invalid environment configuration: ${JSON.stringify(errors)}`);
    error.fieldErrors = errors;
    throw error;
  }

  const data = parsed.data;
  const trustProxy = parseTrustProxyValue(data.TRUST_PROXY);

  return Object.freeze({
    ...data,
    trustProxy,
    cookieSecure: data.NODE_ENV === 'production' ? true : Boolean(data.COOKIE_SECURE),
    corsOrigins: data.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    isDbConfigured: Boolean(data.DB_HOST && data.DB_USER && data.DB_NAME)
  });
}

let loadedEnv;
try {
  loadedEnv = parseEnv(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

export const env = loadedEnv;
