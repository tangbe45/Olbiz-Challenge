import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const makeTempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'olbiz-data-'));

const writeGzipCsv = (filePath: string, content: string): void => {
  const gz = zlib.gzipSync(Buffer.from(content, 'utf8'));
  fs.writeFileSync(filePath, gz);
};

const writeCsv = (filePath: string, content: string): void => {
  fs.writeFileSync(filePath, content, 'utf8');
};

const transactionsHeader =
  'id;service_id;type;wallet;username;phone;amount;fees;dara_fees;dara_id;model;object_id;processor_tx_id;task_id;callback;message;is_running;status;created_on;updated_on;processed_on;data';

const txRow = (overrides: Record<string, string>): string => {
  const base: Record<string, string> = {
    id: '1',
    service_id: 'svc1',
    type: 'CashOut',
    wallet: 'mtn-momo',
    username: 'ABC COMPANY',
    phone: '670000000',
    amount: '1000',
    fees: '"0"',
    dara_fees: '"0"',
    dara_id: '',
    model: 'gateway.PaymentRequest',
    object_id: 'obj1',
    processor_tx_id: 'p1',
    task_id: 't1',
    callback: 'cb',
    message: 'OK',
    is_running: '"0"',
    status: 'Success',
    created_on: '2026-02-10 10:00:00',
    updated_on: '2026-02-10 10:00:01',
    processed_on: '',
    data: '{}',
  };
  const merged = { ...base, ...overrides };
  return [
    merged.id,
    merged.service_id,
    merged.type,
    merged.wallet,
    merged.username,
    merged.phone,
    merged.amount,
    merged.fees,
    merged.dara_fees,
    merged.dara_id,
    merged.model,
    merged.object_id,
    merged.processor_tx_id,
    merged.task_id,
    merged.callback,
    merged.message,
    merged.is_running,
    merged.status,
    merged.created_on,
    merged.updated_on,
    merged.processed_on,
    merged.data,
  ].join(';');
};

const payersHeader =
  'id,created_on,updated_on,client_id,last_payment_on,total_orders_count,total_turnover,total_earnings,service_id';

const payerRow = (overrides: Record<string, string>): string => {
  const base: Record<string, string> = {
    id: 'p1',
    created_on: '2022-01-01 00:00:00',
    updated_on: '2026-01-01 00:00:00',
    client_id: 'ABC COMPANY',
    last_payment_on: '2026-01-01 00:00:00',
    total_orders_count: '0',
    total_turnover: '0',
    total_earnings: '0',
    service_id: 'svc1',
  };
  const merged = { ...base, ...overrides };
  return [
    merged.id,
    merged.created_on,
    merged.updated_on,
    merged.client_id,
    merged.last_payment_on,
    merged.total_orders_count,
    merged.total_turnover,
    merged.total_earnings,
    merged.service_id,
  ].join(',');
};

const setupFixtures = async (options: { transactions: string[]; payers: string[] }) => {
  const dir = makeTempDir();
  const payersDir = path.join(dir, 'Payers');
  fs.mkdirSync(payersDir, { recursive: true });
  writeGzipCsv(path.join(dir, 'transactions.csv.gz'), [transactionsHeader, ...options.transactions].join('\n'));
  writeCsv(path.join(payersDir, 'gateway_payer.csv'), [payersHeader, ...options.payers].join('\n'));

  process.env.DATA_DIR = dir;
  process.env.TRANSACTIONS_FILE = 'transactions.csv.gz';
  process.env.PAYERS_FILE = path.join('Payers', 'gateway_payer.csv');

  // Dynamic import with cache-busting query so env/config is re-read.
  const suffix = `?t=${Date.now()}-${Math.random()}`;
  const dataMod = await import(`./data.service.js${suffix}`);
  const clientMod = await import(`./client.service.js${suffix}`);
  dataMod.clearDataCaches();

  return {
    dir,
    getTopClients: clientMod.getTopClients as (opts: {
      startDate: string;
      endDate: string;
      limit: number;
    }) => Promise<{ startDate: string; endDate: string; count: number; data: Array<{ clientName: string; totalAmount: number; transactionCount: number }> }>,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
};

test('aggregates transactions for the same client', async () => {
  const fx = await setupFixtures({
    payers: [payerRow({ client_id: 'ABC COMPANY', service_id: 'svc1' })],
    transactions: [
      txRow({ id: '1', username: 'ABC COMPANY', amount: '1000', created_on: '2026-02-10 10:00:00', status: 'Success' }),
      txRow({ id: '2', username: 'ABC COMPANY', amount: '2500', created_on: '2026-02-11 10:00:00', status: 'Success' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-02-01', endDate: '2026-02-28', limit: 10 });
    assert.equal(result.count, 1);
    assert.deepEqual(result.data[0]!, { clientName: 'ABC COMPANY', totalAmount: 3500, transactionCount: 2 });
  } finally {
    fx.cleanup();
  }
});

test('merges XXX - CLIENT_NAME with CLIENT_NAME', async () => {
  const fx = await setupFixtures({
    payers: [payerRow({ client_id: 'ABC COMPANY', service_id: 'svc1' })],
    transactions: [
      txRow({ id: '1', username: 'ABC COMPANY', amount: '1000', created_on: '2026-02-10 10:00:00' }),
      txRow({ id: '2', username: 'XXX - ABC COMPANY', amount: '500', created_on: '2026-02-11 10:00:00' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-02-01', endDate: '2026-02-28', limit: 10 });
    assert.equal(result.count, 1);
    assert.equal(result.data[0]!.clientName, 'ABC COMPANY');
    assert.equal(result.data[0]!.totalAmount, 1500);
    assert.equal(result.data[0]!.transactionCount, 2);
  } finally {
    fx.cleanup();
  }
});

test('matches client names case-insensitively', async () => {
  const fx = await setupFixtures({
    payers: [payerRow({ client_id: 'DINOSAT', service_id: 'svc1' })],
    transactions: [
      txRow({ id: '1', username: 'dinosat', amount: '1000', created_on: '2026-03-01 00:00:00' }),
      txRow({ id: '2', username: 'DinoSat', amount: '2000', created_on: '2026-03-02 00:00:00' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-03-01', endDate: '2026-03-31', limit: 10 });
    assert.equal(result.count, 1);
    assert.equal(result.data[0]!.clientName, 'DINOSAT');
    assert.equal(result.data[0]!.totalAmount, 3000);
    assert.equal(result.data[0]!.transactionCount, 2);
  } finally {
    fx.cleanup();
  }
});

test('filters by date range and includes the entire end date', async () => {
  const fx = await setupFixtures({
    payers: [payerRow({ client_id: 'ABC COMPANY', service_id: 'svc1' })],
    transactions: [
      txRow({ id: '1', username: 'ABC COMPANY', amount: '100', created_on: '2026-02-01 00:00:00' }),
      txRow({ id: '2', username: 'ABC COMPANY', amount: '200', created_on: '2026-02-15 12:00:00' }),
      txRow({ id: '3', username: 'ABC COMPANY', amount: '300', created_on: '2026-02-28 23:59:59' }),
      txRow({ id: '4', username: 'ABC COMPANY', amount: '400', created_on: '2026-03-01 00:00:00' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-02-01', endDate: '2026-02-28', limit: 10 });
    assert.equal(result.count, 1);
    assert.equal(result.data[0]!.totalAmount, 600);
    assert.equal(result.data[0]!.transactionCount, 3);
  } finally {
    fx.cleanup();
  }
});

test('counts only successful transactions', async () => {
  const fx = await setupFixtures({
    payers: [payerRow({ client_id: 'ABC COMPANY', service_id: 'svc1' })],
    transactions: [
      txRow({ id: '1', username: 'ABC COMPANY', amount: '1000', status: 'Success' }),
      txRow({ id: '2', username: 'ABC COMPANY', amount: '2000', status: 'FAILED' }),
      txRow({ id: '3', username: 'ABC COMPANY', amount: '3000', status: 'APIError' }),
      txRow({ id: '4', username: 'ABC COMPANY', amount: '4000', status: 'Dropped' }),
      txRow({ id: '5', username: 'ABC COMPANY', amount: '5000', status: 'CANCELLED' }),
      txRow({ id: '6', username: 'ABC COMPANY', amount: '6000', status: '' }),
      txRow({ id: '7', username: 'ABC COMPANY', amount: '7000', status: 'INITIATED' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-02-01', endDate: '2026-02-28', limit: 10 });
    assert.equal(result.count, 1);
    assert.equal(result.data[0]!.totalAmount, 1000);
    assert.equal(result.data[0]!.transactionCount, 1);
  } finally {
    fx.cleanup();
  }
});

test('skips invalid transaction records safely', async () => {
  const fx = await setupFixtures({
    payers: [payerRow({ client_id: 'ABC COMPANY', service_id: 'svc1' })],
    transactions: [
      txRow({ id: '1', username: 'ABC COMPANY', amount: '1000', created_on: '2026-02-10 10:00:00' }),
      txRow({ id: '2', username: '', amount: '2000', created_on: '2026-02-10 10:00:00' }),
      txRow({ id: '3', username: 'ABC COMPANY', amount: 'not-a-number', created_on: '2026-02-10 10:00:00' }),
      txRow({ id: '4', username: 'ABC COMPANY', amount: '3000', created_on: 'bad-date' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-02-01', endDate: '2026-02-28', limit: 10 });
    assert.equal(result.count, 1);
    assert.equal(result.data[0]!.totalAmount, 1000);
    assert.equal(result.data[0]!.transactionCount, 1);
  } finally {
    fx.cleanup();
  }
});

test('sorts by total amount desc and applies limit', async () => {
  const fx = await setupFixtures({
    payers: [
      payerRow({ id: 'p1', client_id: 'ALPHA', service_id: 'svc1' }),
      payerRow({ id: 'p2', client_id: 'BETA', service_id: 'svc1' }),
      payerRow({ id: 'p3', client_id: 'GAMMA', service_id: 'svc1' }),
    ],
    transactions: [
      txRow({ id: '1', username: 'ALPHA', amount: '1000', created_on: '2026-02-10 10:00:00' }),
      txRow({ id: '2', username: 'BETA', amount: '5000', created_on: '2026-02-10 10:00:00' }),
      txRow({ id: '3', username: 'GAMMA', amount: '3000', created_on: '2026-02-10 10:00:00' }),
      txRow({ id: '4', username: 'ALPHA', amount: '2500', created_on: '2026-02-11 10:00:00' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-02-01', endDate: '2026-02-28', limit: 2 });
    assert.equal(result.count, 2);
    assert.deepEqual(result.data.map((r) => r.clientName), ['BETA', 'ALPHA']);
    assert.equal(result.data[0]!.totalAmount, 5000);
    assert.equal(result.data[1]!.totalAmount, 3500);
  } finally {
    fx.cleanup();
  }
});

test('returns empty result when no transactions match', async () => {
  const fx = await setupFixtures({
    payers: [payerRow({ client_id: 'ABC COMPANY', service_id: 'svc1' })],
    transactions: [
      txRow({ id: '1', username: 'ABC COMPANY', amount: '1000', created_on: '2026-01-10 10:00:00' }),
    ],
  });
  try {
    const result = await fx.getTopClients({ startDate: '2026-02-01', endDate: '2026-02-28', limit: 10 });
    assert.deepEqual(result, { startDate: '2026-02-01', endDate: '2026-02-28', count: 0, data: [] });
  } finally {
    fx.cleanup();
  }
});
