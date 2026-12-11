import type { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service.js';

export const getHealth = (_req: Request, res: Response): void => {
  const status = getHealthStatus();
  res.status(200).json(status);
};
