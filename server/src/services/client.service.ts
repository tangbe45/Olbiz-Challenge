import { loadPayers, loadTransactions } from './data.service.js';
import { clientNameKey, normalizeClientName } from '../utils/normalizeClientName.js';

export type TopClient = {
  clientName: string;
  totalAmount: number;
  transactionCount: number;
};

export type TopClientsResult = {
  startDate: string;
  endDate: string;
  count: number;
  data: TopClient[];
};

type DateRange = {
  start: Date;
  end: Date;
  startDate: string;
  endDate: string;
};

const SUCCESS_STATUS = 'success';

const isSuccessStatus = (status: string): boolean => status.trim().toLowerCase() === SUCCESS_STATUS;

const parseAmount = (value: string): number | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  // Amounts in source data are integer FCFA values (e.g. 3000). Reject non-numeric.
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount)) return null;
  return amount;
};

const parseTransactionDate = (value: string): Date | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  // Source format: "YYYY-MM-DD HH:mm:ss" (also seen with fractional seconds in other fields).
  // Treat as UTC to avoid local timezone shifts when comparing date-only ranges.
  const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const hasTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(normalized);
  const iso = hasTimezone ? normalized : `${normalized}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

export const parseDateRange = (startDate: string, endDate: string): DateRange => {
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(startDate) || !datePattern.test(endDate)) {
    throw new RangeError('Dates must use YYYY-MM-DD format.');
  }

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T23:59:59.999Z`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new RangeError('Invalid startDate or endDate.');
  }

  // Guard against impossible dates like 2026-02-31.
  const [sy, sm, sd] = startDate.split('-').map(Number) as [number, number, number];
  const [ey, em, ed] = endDate.split('-').map(Number) as [number, number, number];
  if (start.getUTCFullYear() !== sy || start.getUTCMonth() + 1 !== sm || start.getUTCDate() !== sd) {
    throw new RangeError('startDate is not a valid calendar date.');
  }
  if (end.getUTCFullYear() !== ey || end.getUTCMonth() + 1 !== em || end.getUTCDate() !== ed) {
    throw new RangeError('endDate is not a valid calendar date.');
  }

  if (start.getTime() > end.getTime()) {
    throw new RangeError('startDate must be on or before endDate.');
  }

  return { start, end, startDate, endDate };
};

type ClientAggregate = {
  clientName: string;
  totalAmount: number;
  transactionCount: number;
  hasNonPrefixedName: boolean;
};

const buildPayerIndex = async (): Promise<{
  byServiceAndName: Map<string, string>;
  byNormalizedName: Map<string, string>;
}> => {
  const payers = await loadPayers();
  const byServiceAndName = new Map<string, string>();
  const byNormalizedName = new Map<string, string>();

  for (const payer of payers) {
    const serviceId = (payer.service_id ?? '').trim().toLowerCase();
    const rawName = (payer.client_id ?? '').trim();
    if (!serviceId || !rawName) continue;

    const normalized = normalizeClientName(rawName);
    if (!normalized) continue;

    const serviceKey = `${serviceId}||${clientNameKey(rawName)}`;
    if (!byServiceAndName.has(serviceKey)) {
      byServiceAndName.set(serviceKey, normalized);
    }

    const globalKey = clientNameKey(rawName);
    if (!byNormalizedName.has(globalKey)) {
      byNormalizedName.set(globalKey, normalized);
    }
  }

  return { byServiceAndName, byNormalizedName };
};

export const getTopClients = async (options: {
  startDate: string;
  endDate: string;
  limit: number;
}): Promise<TopClientsResult> => {
  const range = parseDateRange(options.startDate, options.endDate);
  const [transactions, payerIndex] = await Promise.all([
    loadTransactions(),
    buildPayerIndex(),
  ]);

  const aggregates = new Map<string, ClientAggregate>();
  let skippedInvalid = 0;
  let skippedOutOfRange = 0;
  let skippedNonSuccess = 0;

  for (const tx of transactions) {
    const status = tx.status ?? '';
    if (!isSuccessStatus(status)) {
      skippedNonSuccess += 1;
      continue;
    }

    const rawName = (tx.username ?? '').trim();
    const serviceId = (tx.service_id ?? '').trim().toLowerCase();
    const amount = parseAmount(tx.amount ?? '');
    const createdOn = parseTransactionDate(tx.created_on ?? '');

    if (!rawName || !serviceId || amount === null || !createdOn) {
      skippedInvalid += 1;
      continue;
    }

    if (createdOn.getTime() < range.start.getTime() || createdOn.getTime() > range.end.getTime()) {
      skippedOutOfRange += 1;
      continue;
    }

    const normalized = normalizeClientName(rawName);
    if (!normalized) {
      skippedInvalid += 1;
      continue;
    }

    // Resolve identity using the actual relationship (service_id + client_id/username)
    // and fall back to the normalized global client name.
    const serviceKey = `${serviceId}||${clientNameKey(rawName)}`;
    const payerDisplayName =
      payerIndex.byServiceAndName.get(serviceKey) ??
      payerIndex.byNormalizedName.get(clientNameKey(rawName));
    const displayName = payerDisplayName ?? normalized;
    const key = clientNameKey(rawName);

    const existing = aggregates.get(key);
    if (existing) {
      existing.totalAmount += amount;
      existing.transactionCount += 1;
      if (!existing.hasNonPrefixedName && !/^xxx\s*-\s*/i.test(rawName)) {
        existing.clientName = displayName;
        existing.hasNonPrefixedName = true;
      }
    } else {
      aggregates.set(key, {
        clientName: displayName,
        totalAmount: amount,
        transactionCount: 1,
        hasNonPrefixedName: !/^xxx\s*-\s*/i.test(rawName),
      });
    }
  }

  if (skippedInvalid > 0) {
    console.warn(`[clients] Skipped ${skippedInvalid} invalid Success transaction(s) (missing/invalid name, service_id, amount, or date).`);
  }
  // Non-success and out-of-range are expected; log at debug level only in dev.
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[clients] Filter summary: nonSuccess=${skippedNonSuccess}, outOfRange=${skippedOutOfRange}, invalid=${skippedInvalid}, matchedGroups=${aggregates.size}`);
  }

  const sorted = [...aggregates.values()]
    .sort((a, b) => {
      if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
      if (b.transactionCount !== a.transactionCount) return b.transactionCount - a.transactionCount;
      return a.clientName.localeCompare(b.clientName);
    })
    .slice(0, options.limit)
    .map(({ clientName, totalAmount, transactionCount }) => ({
      clientName,
      totalAmount,
      transactionCount,
    }));

  return {
    startDate: range.startDate,
    endDate: range.endDate,
    count: sorted.length,
    data: sorted,
  };
};
