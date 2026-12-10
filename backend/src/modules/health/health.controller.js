import { env } from '../../config/env.js';
import { checkDatabaseHealth } from '../../config/db.js';
import { sendSuccess } from '../../utils/ApiResponse.js';

export function getLiveness(_req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Service is healthy',
    data: {
      service: env.APP_NAME,
      status: 'UP',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime())
    }
  });
}

export async function getReadiness(_req, res) {
  const database = await checkDatabaseHealth();
  const isReady =
    env.NODE_ENV === 'production'
      ? database.connected
      : !database.configured || database.connected;

  return sendSuccess(res, {
    statusCode: isReady ? 200 : 503,
    message: isReady ? 'Service is ready' : 'Service is degraded: database unreachable',
    data: {
      service: env.APP_NAME,
      status: isReady ? 'READY' : 'DEGRADED',
      environment: env.NODE_ENV,
      checks: {
        api: { status: 'UP' },
        database
      }
    }
  });
}
