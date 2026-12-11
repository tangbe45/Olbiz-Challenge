import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

export type AppError = Error & {
  statusCode?: number;
  code?: string;
};

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  const message = statusCode >= 500 && env.nodeEnv === 'production'
    ? 'Internal server error'
    : err.message || 'Internal server error';

  if (env.nodeEnv !== 'production') {
    console.error('[error]', err);
  }

  res.status(statusCode).json({
    error: {
      message,
      code: err.code ?? 'INTERNAL_SERVER_ERROR',
      ...(env.nodeEnv !== 'production' && err.stack ? { stack: err.stack } : {}),
    },
  });
};
