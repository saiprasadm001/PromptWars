import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

export function applySecurityMiddleware(app: Express): void {
  app.use(
    helmet({
      // Allow Google Fonts and inline Tailwind/Vite styles cleanly in production
      contentSecurityPolicy: false,
    })
  );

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
}

export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many AI generation requests. Please wait a few minutes and try again.' },
});
