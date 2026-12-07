import type { NextFunction, Request, Response } from 'express';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Not found' });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON request body' });
    return;
  }

  const isProd = process.env.NODE_ENV === 'production';
  const safeMessage =
    !isProd && err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: safeMessage });
}
