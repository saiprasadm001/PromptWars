import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import { aiRouter } from './routes/ai.js';
import { healthRouter } from './routes/health.js';
import { workspaceRouter } from './routes/workspace.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  const allowedOrigin = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || origin === allowedOrigin || origin === 'http://localhost:8080') {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '100kb' }));

  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many AI generation requests. Please wait a few minutes and try again.' },
  });

  app.use('/api/health', healthRouter);
  app.use('/api/workspace', workspaceRouter);
  app.use('/api/ai', aiLimiter, aiRouter);

  // Serve built React frontend in production if client/dist exists
  const clientDistDir = path.resolve(__dirname, '../../../client/dist');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error && process.env.NODE_ENV !== 'production'
      ? err.message
      : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}
