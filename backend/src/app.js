import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import healthRoutes from './modules/health/health.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultFrontendDistDir = path.resolve(__dirname, '../../frontend/dist');

export function createApp({
  authRouterOptions,
  trustProxy = env.trustProxy,
  serveFrontend = env.NODE_ENV === 'production',
  frontendDistDir = defaultFrontendDistDir
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  if (trustProxy !== false) {
    app.set('trust proxy', trustProxy);
  }
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true
    })
  );

  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/auth', createAuthRouter(authRouterOptions));
  app.use('/api', notFoundHandler);

  const indexHtmlPath = path.join(frontendDistDir, 'index.html');
  if (serveFrontend && fs.existsSync(indexHtmlPath)) {
    app.use(
      express.static(frontendDistDir, {
        index: false,
        maxAge: '1d'
      })
    );

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(indexHtmlPath);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
