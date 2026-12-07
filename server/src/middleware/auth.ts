import type { NextFunction, Request, Response } from 'express';
import type { AuthUser } from '../../../shared/types.js';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../services/authService.js';
import { findUserById } from '../services/localStore.js';

declare global {
  namespace Express {
    interface Request {
      user: AuthUser | null;
    }
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export async function attachAuthUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  req.user = null;
  try {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) {
      next();
      return;
    }

    const tokenUser = verifySessionToken(token);
    if (!tokenUser) {
      next();
      return;
    }

    // Confirm user record still exists in the persistent store
    const stored = await findUserById(tokenUser.id);
    if (stored) {
      req.user = {
        id: stored.id,
        email: stored.email,
        businessName: stored.businessName,
      };
    }
    next();
  } catch (err) {
    next(err);
  }
}
