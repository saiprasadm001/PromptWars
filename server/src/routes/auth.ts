import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { LoginInputSchema, RegisterInputSchema } from '../../../shared/schemas.js';
import type { AuthUser } from '../../../shared/types.js';
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from '../services/authService.js';
import { createAccountUserAndWorkspace, findUserByEmail } from '../services/localStore.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 15 minutes and try again.' },
});

authRouter.post('/register', authLimiter, async (req, res, next) => {
  try {
    const parsed = RegisterInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const { businessName, email, password } = parsed.data;
    const { salt, hash } = await hashPassword(password);

    const created = await createAccountUserAndWorkspace({
      businessName,
      email,
      passwordSalt: salt,
      passwordHash: hash,
    });

    if (!created) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const publicUser: AuthUser = {
      id: created.id,
      email: created.email,
      businessName: created.businessName,
    };
    const token = signSessionToken(publicUser);
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    res.status(201).json({ user: publicUser });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = LoginInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const { email, password } = parsed.data;
    const user = await findUserByEmail(email);

    if (!user) {
      // Mitigate timing-based email enumeration with dummy scrypt work
      await verifyPassword(password, '00000000000000000000000000000000', '00'.repeat(64));
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const publicUser: AuthUser = {
      id: user.id,
      email: user.email,
      businessName: user.businessName,
    };
    const token = signSessionToken(publicUser);
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    res.status(200).json({ user: publicUser });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  const opts = getSessionCookieOptions();
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    sameSite: opts.sameSite,
    path: opts.path,
    secure: opts.secure,
  });
  res.status(200).json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  if (!req.user) {
    res.status(200).json({ authenticated: false, user: null });
    return;
  }
  res.status(200).json({ authenticated: true, user: req.user });
});
