import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export type TransactionRecord = {
  id: string;
  service_id: string;
  type: string;
  wallet: string;
  username: string;
  phone: string;
  amount: string;
  fees: string;
  dara_fees: string;
  dara_id: string;
  model: string;
  object_id: string;
  processor_tx_id: string;
  task_id: string;
  callback: string;
  message: string;
  is_running: string;
  status: string;
  created_on: string;
  updated_on: string;
  processed_on: string;
  data: string;
};

export type PayerRecord = {
  id: string;
  created_on: string;
  updated_on: string;
  client_id: string;
  last_payment_on: string;
  total_orders_count: string;
  total_turnover: string;
  total_earnings: string;
  service_id: string;
};

type Cache<T> = {
  filePath: string;
  mtimeMs: number;
  size: number;
  data: T;
};

let transactionsCache: Cache<TransactionRecord[]> | null = null;
let payersCache: Cache<PayerRecord[]> | null = null;

const stripBom = (value: string): string => value.replace(/^\uFEFF/, '');

const parseCsvLine = (line: string, delimiter: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i] as string;
    const next = line[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      result.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  result.push(current);
  return result;
};

const toRecord = <T extends Record<string, string>>(headers: string[], values: string[]): T => {
  const record: Record<string, string> = {};
  for (let i = 0; i < headers.length; i += 1) {
    const key = headers[i] ?? `col_${i}`;
    if (i < values.length) {
      record[key] = values[i] ?? '';
    } else {
      record[key] = '';
    }
  }
  // If the row has extra delimiter-separated values (e.g. unquoted data field),
  // merge the overflow into the last known column.
  if (values.length > headers.length && headers.length > 0) {
    const lastKey = headers[headers.length - 1] as string;
    record[lastKey] = values.slice(headers.length - 1).join(';');
  }
  return record as T;
};

const getFileStat = (filePath: string): { mtimeMs: number; size: number } => {
  const stat = fs.statSync(filePath);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
};

const isCacheValid = <T>(cache: Cache<T> | null, filePath: string): cache is Cache<T> => {
  if (!cache || cache.filePath !== filePath) return false;
  try {
    const stat = getFileStat(filePath);
    return stat.mtimeMs === cache.mtimeMs && stat.size === cache.size;
  } catch {
    return false;
  }
};

const readCsvFile = async <T extends Record<string, string>>(
  filePath: string,
  delimiter: string,
): Promise<T[]> => {
  const rows: T[] = [];
  let headers: string[] | null = null;
  let lineNumber = 0;
  let malformed = 0;

  const input = fs.createReadStream(filePath);
  const rl = readline.createInterface({ input, crlfDelay: Infinity });

  for await (const rawLine of rl) {
    lineNumber += 1;
    const line = lineNumber === 1 ? stripBom(rawLine) : rawLine;
    if (line.trim() === '') continue;

    if (!headers) {
      headers = parseCsvLine(line, delimiter).map((h) => h.trim());
      continue;
    }

    try {
      const values = parseCsvLine(line, delimiter);
      const record = toRecord<T>(headers, values);
      rows.push(record);
    } catch (error) {
      malformed += 1;
      if (malformed <= 10) {
        console.error(`[data] Malformed row in ${path.basename(filePath)} at line ${lineNumber}:`, error);
      }
    }
  }

  if (malformed > 0) {
    console.error(`[data] ${path.basename(filePath)}: skipped ${malformed} malformed row(s) out of ${lineNumber - 1} data line(s).`);
  }

  if (!headers) {
    throw new Error(`CSV file is empty or missing header: ${filePath}`);
  }

  return rows;
};

const readGzipCsvFile = async <T extends Record<string, string>>(
  filePath: string,
  delimiter: string,
): Promise<T[]> => {
  const rows: T[] = [];
  let headers: string[] | null = null;
  let lineNumber = 0;
  let malformed = 0;

  const fileStream = fs.createReadStream(filePath);
  const gunzip = zlib.createGunzip();
  const input = fileStream.pipe(gunzip);
  const rl = readline.createInterface({ input, crlfDelay: Infinity });

  try {
    for await (const rawLine of rl) {
      lineNumber += 1;
      const line = lineNumber === 1 ? stripBom(rawLine) : rawLine;
      if (line.trim() === '') continue;

      if (!headers) {
        headers = parseCsvLine(line, delimiter).map((h) => h.trim());
        continue;
      }

      try {
        const values = parseCsvLine(line, delimiter);
        const record = toRecord<T>(headers, values);
        rows.push(record);
      } catch (error) {
        malformed += 1;
        if (malformed <= 10) {
          console.error(`[data] Malformed row in ${path.basename(filePath)} at line ${lineNumber}:`, error);
        }
      }
    }
  } finally {
    rl.close();
    gunzip.destroy();
    fileStream.destroy();
  }

  if (malformed > 0) {
    console.error(
      `[data] ${path.basename(filePath)}: skipped ${malformed} malformed row(s) out of ${Math.max(0, lineNumber - 1)} data line(s).`,
    );
  }

  if (!headers) {
    throw new Error(`CSV file is empty or missing header: ${filePath}`);
  }

  return rows;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultDataDir = path.resolve(__dirname, '../../');

const getDataDir = (): string => {
  const fromEnv = process.env.DATA_DIR;
  return fromEnv ? path.resolve(fromEnv) : defaultDataDir;
};

export const resolveDataPath = (fileName: string): string => {
  return path.resolve(getDataDir(), fileName);
};

export const getTransactionsFilePath = (): string =>
  resolveDataPath(process.env.TRANSACTIONS_FILE ?? 'transactions.csv.gz');

export const getPayersFilePath = (): string =>
  resolveDataPath(process.env.PAYERS_FILE ?? path.join('Payers', 'gateway_payer.csv'));

export const loadTransactions = async (): Promise<TransactionRecord[]> => {
  const filePath = getTransactionsFilePath();
  if (isCacheValid(transactionsCache, filePath)) {
    return transactionsCache.data;
  }

  const stat = getFileStat(filePath);
  const data = await readGzipCsvFile<TransactionRecord>(filePath, ';');
  transactionsCache = { filePath, mtimeMs: stat.mtimeMs, size: stat.size, data };
  console.log(`[data] Loaded ${data.length} transaction(s) from ${filePath}`);
  return data;
};

export const loadPayers = async (): Promise<PayerRecord[]> => {
  const filePath = getPayersFilePath();
  if (isCacheValid(payersCache, filePath)) {
    return payersCache.data;
  }

  const stat = getFileStat(filePath);
  const data = await readCsvFile<PayerRecord>(filePath, ',');
  payersCache = { filePath, mtimeMs: stat.mtimeMs, size: stat.size, data };
  console.log(`[data] Loaded ${data.length} payer(s) from ${filePath}`);
  return data;
};

export const clearDataCaches = (): void => {
  transactionsCache = null;
  payersCache = null;
};
