import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachAuthUser } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { aiRateLimiter, applySecurityMiddleware } from './middleware/security.js';
import { aiRouter } from './routes/ai.js';
import { authRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { workspaceRouter } from './routes/workspace.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  applySecurityMiddleware(app);
  app.use(attachAuthUser);

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/workspace', workspaceRouter);
  app.use('/api/ai', aiRateLimiter, aiRouter);

  // Serve built React frontend in production (supports both tsx dev and tsc compiled dist paths)
  const clientDistDir = [
    path.resolve(__dirname, '../../../../client/dist'),
    path.resolve(__dirname, '../../../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
  ].find((dir) => fs.existsSync(path.join(dir, 'index.html')));

  if (clientDistDir) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
