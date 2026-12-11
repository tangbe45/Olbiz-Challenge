import type { Request, Response } from 'express';
import { getTopClients } from '../services/client.service.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parseLimit = (value: unknown): number => {
  if (value === undefined || value === null || value === '') {
    return DEFAULT_LIMIT;
  }

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new RangeError('limit must be a positive integer.');
  }

  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new RangeError(`limit must be an integer between 1 and ${MAX_LIMIT}.`);
  }

  return limit;
};

export const getTopClientsHandler = async (req: Request, res: Response): Promise<void> => {
  const { startDate, endDate, limit } = req.query;

  if (typeof startDate !== 'string' || typeof endDate !== 'string') {
    res.status(400).json({
      success: false,
      error: {
        message: 'Query parameters startDate and endDate are required (YYYY-MM-DD).',
        code: 'INVALID_QUERY',
      },
    });
    return;
  }

  if (!DATE_PATTERN.test(startDate) || !DATE_PATTERN.test(endDate)) {
    res.status(400).json({
      success: false,
      error: {
        message: 'startDate and endDate must use YYYY-MM-DD format.',
        code: 'INVALID_DATE_FORMAT',
      },
    });
    return;
  }

  let parsedLimit: number;
  try {
    parsedLimit = parseLimit(limit);
  } catch (error) {
    res.status(400).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Invalid limit.',
        code: 'INVALID_LIMIT',
      },
    });
    return;
  }

  try {
    const result = await getTopClients({ startDate, endDate, limit: parsedLimit });

    res.status(200).json({
      success: true,
      period: {
        startDate: result.startDate,
        endDate: result.endDate,
      },
      count: result.count,
      data: result.data,
    });
  } catch (error) {
    if (error instanceof RangeError) {
      res.status(400).json({
        success: false,
        error: {
          message: error.message,
          code: 'INVALID_DATE_RANGE',
        },
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Failed to compute top clients.';
    console.error('[clients] Failed to compute top clients:', error);
    res.status(500).json({
      success: false,
      error: {
        message,
        code: 'TOP_CLIENTS_FAILED',
      },
    });
  }
};
