import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import certificateRoutes from './routes/certificateRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(__dirname, '../../frontend/dist');

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const corsMiddleware = cors({
    origin(origin, callback) {
      if (!origin || env.clientUrls.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Download-Token'],
  });

  app.use((req, res, next) => {
    const origin = req.get('origin');
    const requestOrigin = `${req.protocol}://${req.get('host')}`;
    if (origin && origin === requestOrigin) return next();
    return corsMiddleware(req, res, next);
  });

  app.use(express.json({ limit: '32kb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'e-certificate-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/certificates', certificateRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ message: 'API route not found.' });
  });

  if (env.nodeEnv === 'production') {
    app.use(express.static(frontendDist));
    app.get('*', (_req, res, next) => {
      res.sendFile(path.join(frontendDist, 'index.html'), (err) => {
        if (err) next(err);
      });
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ message: 'Page not found.' });
  });

  app.use((err, _req, res, _next) => {
    if (err.message === 'Origin not allowed by CORS policy') {
      return res.status(403).json({ message: err.message });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Invalid JSON request body.' });
    }
    console.error('Unhandled API error:', err);
    return res.status(500).json({
      message: 'An unexpected server error occurred. Please try again later.',
    });
  });

  return app;
}
