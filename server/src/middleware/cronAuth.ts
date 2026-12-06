import type { NextFunction, Request, Response } from 'express';

/**
 * Protects Vercel Cron endpoints using the CRON_SECRET bearer token.
 */
export function verifyCronSecret(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;

  if (!secret || authHeader !== `Bearer ${secret}`) {
    res.status(401).json({ error: 'Unauthorized cron invocation' });
    return;
  }

  next();
}
