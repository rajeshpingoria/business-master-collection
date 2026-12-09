import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  base: {
    service: env.APP_NAME,
    env: env.NODE_ENV
  },
  redact: {
    paths: ['req.headers.authorization', 'password', 'token', 'refreshToken'],
    censor: '[REDACTED]'
  }
});
