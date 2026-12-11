import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const toNumber = (value: string | undefined, fallback: number): number => {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Default to server/ directory (contains transactions.csv.gz and Payers/)
const defaultDataDir = path.resolve(__dirname, '../../');

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: toNumber(process.env.PORT, 5000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  apiPrefix: process.env.API_PREFIX ?? '/api',
  dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : defaultDataDir,
  transactionsFile: process.env.TRANSACTIONS_FILE ?? 'transactions.csv.gz',
  payersFile: process.env.PAYERS_FILE ?? path.join('Payers', 'gateway_payer.csv'),
} as const;

export const isProduction = env.nodeEnv === 'production';
