import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import certificateRoutes from './routes/certificateRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.clientUrls.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS policy'));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Download-Token'],
    })
  );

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

  app.use((_req, res) => {
    res.status(404).json({ message: 'API route not found.' });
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
