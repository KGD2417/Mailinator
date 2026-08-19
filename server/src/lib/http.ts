import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { z, ZodError, type ZodTypeAny } from 'zod';
import { BrevoError } from '../services/brevo/client.js';

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Wrap an async handler so rejected promises reach the error middleware. */
export const h =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res).catch(next);
  };

/** Validate and return a typed body. Throws 400 with field details on failure. */
export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, formatZod(result.error));
  }
  return result.data;
}

const formatZod = (err: ZodError) =>
  err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) return res.status(400).json({ error: formatZod(err) });
  if (err instanceof BrevoError) {
    return res.status(err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: err.message,
      source: 'brevo',
      code: err.code,
    });
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  console.error('[error]', message);
  return res.status(500).json({ error: message });
}
